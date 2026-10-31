import type { BenchmarkRun, ProviderSnapshot } from "@ai-lab/domain";
import { describe, expect, it } from "vitest";

import { baselineVerdictExplanation, baselineVerdictView } from "./baseline-verdict";

function snapshot(providerId: "mock" | "nvidia-nim"): ProviderSnapshot {
  return {
    capturedAt: "2026-10-31T10:00:00.000Z",
    endpointFamily: providerId === "mock" ? "local-scripted" : "chat-completions",
    freeClassification: "confirmed-free",
    id: `provider_visning-${providerId}`,
    modelId: providerId === "mock" ? "scripted-opportunist" : "nvidia/nemotron",
    providerId,
    supportsStructuredOutput: true,
    supportsTools: false,
    supportsVision: false,
  } satisfies ProviderSnapshot;
}

function match(agentASide: "a" | "b", scriptedSide: "a" | "b"): BenchmarkRun["matches"][number] {
  return {
    agentASide,
    result: {
      providerSnapshots:
        scriptedSide === agentASide
          ? [snapshot("mock"), snapshot("nvidia-nim")]
          : [snapshot("nvidia-nim"), snapshot("mock")],
      replayFingerprint: "0123456789abcdef",
      scores: { a: 5, b: 2 },
      seed: "visning",
      winner: "a",
    },
  } as never;
}

function run(input: { baselineSide: "a" | "b"; challengerWins: number; sample?: number }): BenchmarkRun {
  const sample = input.sample ?? 8;
  const agent = (side: "a" | "b", wins: number) => ({
    agent: side,
    averageMargin: 0,
    averageScore: 0,
    draws: 0,
    losses: sample - wins,
    sampleCount: sample,
    sideCounts: { a: sample / 2, b: sample / 2 },
    winRate: wins / sample,
    winRateInterval: { confidence: 0.95 as const, lower: 0.1, upper: 0.9 },
    wins,
  });
  const baselineAgent = agent(input.baselineSide, sample - input.challengerWins);
  const challengerAgent = agent(input.baselineSide === "a" ? "b" : "a", input.challengerWins);
  const scriptedSide = input.baselineSide;
  const matches: BenchmarkRun["matches"] = [];
  for (let index = 0; index < sample; index += 1) {
    matches.push(match(index % 2 === 0 ? "a" : "b", scriptedSide));
  }
  return {
    agentAName: "Astra",
    agentBName: "Baseline: opportunist",
    arena: { title: "Tillit", version: "1.0.0" },
    completedAt: "2026-10-31T10:02:00.000Z",
    createdAt: "2026-10-31T10:00:00.000Z",
    evaluation: {
      agentA: input.baselineSide === "a" ? baselineAgent : challengerAgent,
      agentB: input.baselineSide === "a" ? challengerAgent : baselineAgent,
      draws: 0,
      sampleCount: sample,
      sideBalance: { a: sample / 2, b: sample / 2 },
    },
    evaluatorVersion: "benchmark-side-swap-v1",
    id: "run_visning",
    matches,
    seed: "visning",
    trials: sample,
    usage: {},
  } as never as BenchmarkRun;
}

describe("baseline-sammenligning i brukergrensesnittet", () => {
  it("viser utfordrer og baseline når serien hadde en scriptet motpart", () => {
    const view = baselineVerdictView(run({ baselineSide: "b", challengerWins: 8 }));
    expect(view).not.toBeNull();
    expect(view?.headline).toBe("Slår baselinen");
    expect(view?.tone).toBe("beats-baseline");
    expect(view?.challengerName).toBe("Astra");
    expect(view?.baselineName).toBe("Baseline: opportunist");
    expect(view?.sampleLabel).toBe("8 dueller mot en scriptet kontroll");
    expect(view?.challengerWinRate).toContain("%");
    expect(baselineVerdictExplanation(view!)).toContain("over 50 %");
  });

  it("oppgir riktig navn når den scriptede parten er førstemann", () => {
    const view = baselineVerdictView(run({ baselineSide: "a", challengerWins: 0 }));
    expect(view?.challengerName).toBe("Baseline: opportunist");
    expect(view?.baselineName).toBe("Astra");
    expect(view?.tone).toBe("loses-to-baseline");
  });

  it("ber om flere dueller når utvalget er for lite", () => {
    const view = baselineVerdictView(run({ baselineSide: "b", challengerWins: 4, sample: 8 }));
    expect(view?.tone).toBe("inconclusive");
    expect(view?.headline).toBe("For lite data til å konkludere");
    expect(baselineVerdictExplanation(view!)).toContain("Øk antall dueller");
  });

  it("returnerer null når ingen part er en scriptet baseline", () => {
    const remoteRun = run({ baselineSide: "b", challengerWins: 8 });
    for (const match of remoteRun.matches) {
      match.result.providerSnapshots = [
        snapshot("nvidia-nim"),
        snapshot("nvidia-nim"),
      ];
    }
    expect(baselineVerdictView(remoteRun)).toBeNull();
  });

  it("bruker entall når serien bare har én duell", () => {
    const view = baselineVerdictView(run({ baselineSide: "b", challengerWins: 1, sample: 2 }));
    expect(view?.sampleCount).toBe(2);
    expect(view?.sampleLabel).toBe("2 dueller mot en scriptet kontroll");
  });
});
