import {
  compareBenchmarkRunAgainstBaseline,
  type BaselineComparison,
} from "@ai-lab/evaluation";
import type { BenchmarkRun } from "@ai-lab/domain";

export type BaselineVerdictTone = "beats-baseline" | "inconclusive" | "loses-to-baseline";

export type BaselineVerdictView = {
  baselineName: string;
  baselineWinRate: string;
  challengerName: string;
  challengerWinRate: string;
  drawRate: string;
  headline: string;
  sampleCount: number;
  sampleLabel: string;
  tone: BaselineVerdictTone;
};

const headlines: Record<BaselineVerdictTone, string> = {
  "beats-baseline": "Slår baselinen",
  inconclusive: "For lite data til å konkludere",
  "loses-to-baseline": "Ligger under baselinen",
};

function percent(value: number): string {
  return `${Math.round(value * 100)} %`;
}

function interval(values: { lower: number; upper: number }): string {
  return `${percent(values.lower)}–${percent(values.upper)}`;
}

/**
 * Visningsmodell for baseline-sammenligningen. Ren logikk: den returnerer null
 * når ingen part i serien er en scriptet baseline, slik at UI ikke behøver å
 * gjette. Kopien er norsk og forklarer nullhypotesen uten teknisk sjargong.
 */
export function baselineVerdictView(
  run: BenchmarkRun,
): BaselineVerdictView | null {
  const comparison = compareBenchmarkRunAgainstBaseline(run);
  if (comparison === null) return null;
  return baselineVerdictFromComparison(run, comparison);
}

export function baselineVerdictFromComparison(
  run: BenchmarkRun,
  comparison: BaselineComparison,
): BaselineVerdictView {
  return {
    baselineName: comparison.baseline === "a" ? run.agentAName : run.agentBName,
    baselineWinRate: interval(comparison.baselineWinRate),
    challengerName: comparison.challenger === "a" ? run.agentAName : run.agentBName,
    challengerWinRate: interval(comparison.challengerWinRate),
    drawRate: percent(comparison.drawRate),
    headline: headlines[comparison.verdict],
    sampleCount: comparison.sampleCount,
    sampleLabel:
      comparison.sampleCount === 1
        ? "1 duell mot en scriptet kontroll"
        : `${comparison.sampleCount} dueller mot en scriptet kontroll`,
    tone: comparison.verdict,
  };
}

export function baselineVerdictExplanation(view: BaselineVerdictView): string {
  if (view.tone === "beats-baseline") {
    return "Intervallet holder seg over 50 %, så seiersraten er statistisk sikker i denne serien.";
  }
  if (view.tone === "loses-to-baseline") {
    return "Intervallet holder seg under 50 %, så baselinen vinner i denne serien.";
  }
  return `Intervallet krysser 50 %. Øk antall dueller i serien før du trekker en konklusjon (${view.drawRate} av duellene ble uavgjort).`;
}
