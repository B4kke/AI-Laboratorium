import type {
  BenchmarkAgentEvaluation,
  BenchmarkEvaluation,
  BenchmarkMatch,
  BenchmarkRun,
  BenchmarkSide,
  ProviderSnapshot,
} from "@ai-lab/domain";
import { describe, expect, it } from "vitest";

import {
  baselineComparisonVersion,
  compareAgainstBaseline,
  compareBenchmarkRunAgainstBaseline,
  isScriptedProviderSnapshot,
} from "./baseline";
import { wilsonInterval } from "./statistics";

function agentEvaluation(
  agent: BenchmarkSide,
  wins: number,
  draws: number,
  losses: number,
): BenchmarkAgentEvaluation {
  const sampleCount = wins + draws + losses;
  return {
    agent,
    averageMargin: 0,
    averageScore: 0,
    draws,
    losses,
    sampleCount,
    sideCounts: { a: sampleCount / 2, b: sampleCount / 2 },
    winRate: wins / sampleCount,
    winRateInterval: wilsonInterval(wins, sampleCount),
    wins,
  };
}

function evaluation(sideA: [number, number, number], sideB: [number, number, number]) {
  const [aWins, aDraws, aLosses] = sideA;
  const [bWins, bDraws, bLosses] = sideB;
  return {
    agentA: agentEvaluation("a", aWins, aDraws, aLosses),
    agentB: agentEvaluation("b", bWins, bDraws, bLosses),
    draws: aDraws + bDraws,
    sampleCount: aWins + aDraws + aLosses,
    sideBalance: { a: 4, b: 4 },
  } satisfies BenchmarkEvaluation;
}

function snapshot(providerId: "mock" | "nvidia-nim"): ProviderSnapshot {
  return {
    capturedAt: "2026-10-25T10:00:00.000Z",
    endpointFamily: providerId === "mock" ? "local-scripted" : "chat-completions",
    freeClassification: "confirmed-free",
    id: `snap_${providerId}`,
    modelId: providerId === "mock" ? "scripted-opportunist" : "nvidia/nemotron",
    providerId,
    supportsStructuredOutput: true,
    supportsTools: false,
    supportsVision: false,
  } satisfies ProviderSnapshot;
}

function match(agentASide: BenchmarkSide, scriptedSide: BenchmarkSide): BenchmarkMatch {
  // `providerSnapshots` er alltid [agent A, agent B]. Agent A er scriptet når
  // den spiller den scriptede siden.
  const snapshots: [ProviderSnapshot, ProviderSnapshot] =
    scriptedSide === agentASide
      ? [snapshot("mock"), snapshot("nvidia-nim")]
      : [snapshot("nvidia-nim"), snapshot("mock")];
  return {
    agentASide,
    result: { agentASide, providerSnapshots: snapshots, winner: agentASide },
  } as never;
}

function run(matches: readonly BenchmarkMatch[], evaluationValue: BenchmarkEvaluation) {
  return { evaluation: evaluationValue, matches } as never as BenchmarkRun;
}

describe("baseline-sammenligning", () => {
  it("er versjonert og eksponerer nullhypotesen", () => {
    const comparison = compareAgainstBaseline(evaluation([8, 0, 0], [0, 0, 8]), "b");
    expect(comparison.version).toBe(baselineComparisonVersion);
    expect(comparison.threshold).toBe(0.5);
    expect(comparison.baseline).toBe("b");
    expect(comparison.challenger).toBe("a");
  });

  it("kaller eneke seire over baseline decisiv", () => {
    const comparison = compareAgainstBaseline(evaluation([8, 0, 0], [0, 0, 8]), "b");
    expect(comparison.verdict).toBe("beats-baseline");
    expect(comparison.decisive).toBe(true);
    expect(comparison.baselineWinRate.lower).toBeLessThan(0.5);
  });

  it("holder små utvalg ukonkluderende", () => {
    const comparison = compareAgainstBaseline(evaluation([2, 0, 1], [1, 0, 2]), "b");
    expect(comparison.verdict).toBe("inconclusive");
    expect(comparison.decisive).toBe(false);
    expect(comparison.drawRate).toBe(0);
  });

  it("markerer nederlag mot baseline som decisivt når utvalget er stort nok", () => {
    const comparison = compareAgainstBaseline(evaluation([0, 0, 8], [8, 0, 0]), "b");
    expect(comparison.verdict).toBe("loses-to-baseline");
    expect(comparison.decisive).toBe(true);
  });

  it("er speilet når defaultsiden bytter", () => {
    const mirrored = compareAgainstBaseline(evaluation([0, 0, 8], [8, 0, 0]), "a");
    expect(mirrored.baseline).toBe("a");
    expect(mirrored.challenger).toBe("b");
    expect(mirrored.verdict).toBe("beats-baseline");
  });

  it("avviser en evaluering der partene ikke har like mange dueller", () => {
    const incomplete = {
      ...evaluation([8, 0, 0], [0, 0, 8]),
      agentA: agentEvaluation("a", 4, 0, 0),
    } satisfies BenchmarkEvaluation;
    expect(() => compareAgainstBaseline(incomplete, "b")).toThrow();
  });
});

describe("baseline-deteksjon i en benchmark-run", () => {
  const evaluationValue = evaluation([8, 0, 0], [0, 0, 8]);

  it("gjenkjenner en scriptet motpart på én side", () => {
    const comparison = compareBenchmarkRunAgainstBaseline(
      run([match("a", "b"), match("b", "b"), match("a", "b"), match("b", "b")], evaluationValue),
    );
    expect(comparison?.baseline).toBe("b");
    expect(comparison?.verdict).toBe("beats-baseline");
  });

  it("gjenkjenner en scriptet første part", () => {
    const comparison = compareBenchmarkRunAgainstBaseline(
      run([match("a", "a"), match("b", "a")], evaluation([8, 0, 0], [0, 0, 8])),
    );
    expect(comparison?.baseline).toBe("a");
    expect(comparison?.verdict).toBe("loses-to-baseline");
  });

  it("returnerer null når begge parter er ekte modeller", () => {
    const bothRemote = (agentASide: BenchmarkSide): BenchmarkMatch =>
      ({ agentASide, result: { providerSnapshots: [snapshot("nvidia-nim"), snapshot("nvidia-nim")] } }) as never;
    expect(
      compareBenchmarkRunAgainstBaseline(run([bothRemote("a")], evaluationValue)),
    ).toBeNull();
  });

  it("returnerer null når begge parter er scriptede", () => {
    const bothScripted = (agentASide: BenchmarkSide): BenchmarkMatch =>
      ({ agentASide, result: { providerSnapshots: [snapshot("mock"), snapshot("mock")] } }) as never;
    expect(
      compareBenchmarkRunAgainstBaseline(
        run([bothScripted("a"), bothScripted("b")], evaluationValue),
      ),
    ).toBeNull();
  });
});

describe("scriptet provider-snapshot", () => {
  it("skiller lokale baselines fra ekte modelldrevne providers", () => {
    expect(isScriptedProviderSnapshot(snapshot("mock"))).toBe(true);
    expect(isScriptedProviderSnapshot(snapshot("nvidia-nim"))).toBe(false);
  });
});

describe("komplett provider-bevis ved sidebytte", () => {
  it.each(["a", "b"] as const)("avviser manglende motpart når agent A spiller %s", (agentASide) => {
    const complete = match(agentASide, "a");
    const providerSnapshots = [...complete.result.providerSnapshots];
    delete providerSnapshots[agentASide === "a" ? 1 : 0];
    const incomplete = {
      ...complete,
      result: { ...complete.result, providerSnapshots },
    } as BenchmarkMatch;
    const other = match(agentASide === "a" ? "b" : "a", "a");
    expect(compareBenchmarkRunAgainstBaseline(run([incomplete, other], evaluation([0, 0, 2], [2, 0, 0])))).toBeNull();
  });
});

it("returns null for an imported benchmark without a snapshot tuple", () => {
  const complete = match("a", "a");
  const legacy = match("b", "a");
  const incomplete = { ...legacy, result: { ...legacy.result, providerSnapshots: undefined } } as unknown as BenchmarkMatch;
  expect(compareBenchmarkRunAgainstBaseline(run([complete, incomplete], evaluation([0, 0, 2], [2, 0, 0])))).toBeNull();
});

it("returns null when an imported match has a null opponent snapshot", () => {
  const complete = match("a", "a");
  const swapped = match("b", "a");
  const incomplete = {
    ...swapped,
    result: { ...swapped.result, providerSnapshots: [null, swapped.result.providerSnapshots[1]] },
  } as unknown as BenchmarkMatch;
  expect(compareBenchmarkRunAgainstBaseline(run([complete, incomplete], evaluation([0, 0, 2], [2, 0, 0])))).toBeNull();
});
