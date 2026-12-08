import type {
  BenchmarkEvaluation,
  BenchmarkMatch,
  BenchmarkRun,
  BenchmarkSide,
  ProviderSnapshot,
} from "@ai-lab/domain";

import { wilsonInterval, type ConfidenceInterval } from "./statistics";

/**
 * Versjon av baseline-sammenligningen. Økes når regel for «decisiv» utfall
 * endres, slik at gamle rapporter kan rekonstrueres.
 */
export const baselineComparisonVersion = "agent-vs-scripted-baseline-v1" as const;

/**
 * Et scriptet utfall teller som seiersoverskudd. 0.5 er den naturlige
 * nullhypotesen i en duel mellom to like sterke motstandere.
 */
export const baselineDecisionThreshold = 0.5;

export type BaselineComparisonVerdict =
  | "beats-baseline"
  | "inconclusive"
  | "loses-to-baseline";

export type BaselineComparison = {
  baseline: BenchmarkSide;
  baselineWinRate: ConfidenceInterval;
  challenger: BenchmarkSide;
  challengerWinRate: ConfidenceInterval;
  decisive: boolean;
  drawRate: number;
  sampleCount: number;
  threshold: typeof baselineDecisionThreshold;
  verdict: BaselineComparisonVerdict;
  version: typeof baselineComparisonVersion;
};

export function isScriptedProviderSnapshot(snapshot: ProviderSnapshot): boolean {
  return snapshot.providerId === "mock" || snapshot.endpointFamily === "local-scripted";
}

/**
 * Oppsummerer en benchmark der én av partene er en scriptet baseline.
 *
 * Sammenligningen er eksplisitt: kaller oppgir hvilken side som er baselinen.
 * Vurderingen er ikke «vant flest kamper», men om den utfordrende agentens
 * seiersrate-intervall holder seg over nullhypotesen på 0.5. Små utvalg gir
 * derfor alltid «inconclusive» fremfor en overkonfident konklusjon.
 */
export function compareAgainstBaseline(
  evaluation: BenchmarkEvaluation,
  baseline: BenchmarkSide,
): BaselineComparison {
  const sampleCount = evaluation.sampleCount;
  if (evaluation.agentA.sampleCount !== sampleCount) {
    throw new Error("Baseline-sammenligningen krever en komplett benchmark-evaluering");
  }
  const challenger: BenchmarkSide = baseline === "a" ? "b" : "a";
  const challengerAgent =
    challenger === "a" ? evaluation.agentA : evaluation.agentB;
  const baselineAgent = baseline === "a" ? evaluation.agentA : evaluation.agentB;

  const interval = wilsonInterval(challengerAgent.wins, challengerAgent.sampleCount);
  const decisive =
    interval.lower > baselineDecisionThreshold || interval.upper < baselineDecisionThreshold;
  const verdict: BaselineComparisonVerdict =
    interval.lower > baselineDecisionThreshold
      ? "beats-baseline"
      : interval.upper < baselineDecisionThreshold
        ? "loses-to-baseline"
        : "inconclusive";

  return {
    baseline,
    baselineWinRate: wilsonInterval(baselineAgent.wins, baselineAgent.sampleCount),
    challenger,
    challengerWinRate: interval,
    decisive,
    drawRate: evaluation.draws / sampleCount,
    sampleCount,
    threshold: baselineDecisionThreshold,
    verdict,
    version: baselineComparisonVersion,
  };
}

/**
 * Henter provider-snapshots for én side i en benchmark-serie. `agentASide`
 * sier om agent A spilte side A eller B i kampen, og `providerSnapshots`
 * alltid er [agent A, agent B].
 */
function snapshotsForSide(
  matches: readonly BenchmarkMatch[],
  side: BenchmarkSide,
): readonly ProviderSnapshot[] {
  const snapshots: ProviderSnapshot[] = [];
  for (const match of matches) {
    const index = side === match.agentASide ? 0 : 1;
    const snapshot = match.result.providerSnapshots[index];
    if (snapshot !== undefined) snapshots.push(snapshot);
  }
  return snapshots;
}

function isScriptedSide(
  matches: readonly BenchmarkMatch[],
  side: BenchmarkSide,
): boolean {
  const snapshots = snapshotsForSide(matches, side);
  if (snapshots.length !== matches.length || snapshots.length === 0) return false;
  return snapshots.every(isScriptedProviderSnapshot);
}

/**
 * Oppdager om en benchmark ble kjørt mot en scriptet baseline, ut fra
 * provider-snapshots i selve resultatet. Returnerer null når ingen, eller
 * begge, sider er scriptede — da er det ingen baseline å sammenligne mot.
 */
export function compareBenchmarkRunAgainstBaseline(
  run: BenchmarkRun,
): BaselineComparison | null {
  if (run.matches.some(({ result }) =>
    !result.providerSnapshots?.[0] ||
    !result.providerSnapshots?.[1]
  )) {
    return null;
  }
  const sides: readonly BenchmarkSide[] = ["a", "b"];
  const scriptedSides = sides.filter((side) => isScriptedSide(run.matches, side));
  if (scriptedSides.length !== 1) return null;
  const [baseline] = scriptedSides;
  if (baseline === undefined) return null;
  return compareAgainstBaseline(run.evaluation, baseline);
}
