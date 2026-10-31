import type { BenchmarkRun, ProviderSnapshot } from "@ai-lab/domain";
import { wilsonInterval } from "@ai-lab/evaluation";
import { describe, expect, it } from "vitest";

import { createBenchmarkReportHtml, createBenchmarkReportPdf } from "./index";

function agentEvaluation(
  agent: "a" | "b",
  wins: number,
  losses: number,
  draws: number,
): BenchmarkRun["evaluation"]["agentA"] {
  const sampleCount = wins + losses + draws;
  return {
    agent,
    averageMargin: agent === "a" ? 1.5 : -1.5,
    averageScore: agent === "a" ? 4 : 2,
    draws,
    losses,
    sampleCount,
    sideCounts: { a: sampleCount / 2, b: sampleCount / 2 },
    winRate: wins / sampleCount,
    winRateInterval: wilsonInterval(wins, sampleCount),
    wins,
  };
}

function snapshot(providerId: "mock" | "nvidia-nim"): ProviderSnapshot {
  return {
    capturedAt: "2026-10-25T10:00:00.000Z",
    endpointFamily: providerId === "mock" ? "local-scripted" : "chat-completions",
    freeClassification: "confirmed-free",
    id: `provider_rapport-${providerId}`,
    modelId: providerId === "mock" ? "scripted-opportunist" : "nvidia/nemotron",
    providerId,
    supportsStructuredOutput: true,
    supportsTools: false,
    supportsVision: false,
  } satisfies ProviderSnapshot;
}

/**
 * `scriptedSide` er den siden som spilles av den scriptede baselinen.
 * `providerSnapshots` er alltid [agent A, agent B].
 */
function matchFixture(agentASide: "a" | "b", scriptedSide: "a" | "b"): BenchmarkRun["matches"][number] {
  const providerSnapshots =
    scriptedSide === agentASide
      ? [snapshot("mock"), snapshot("nvidia-nim")]
      : [snapshot("nvidia-nim"), snapshot("mock")];
  return {
    agentASide,
    result: {
      providerSnapshots,
      replayFingerprint: "0123456789abcdef",
      scores: { a: 5, b: 2 },
      seed: "benchmark-rapport",
      winner: "a",
    },
  } as never;
}

function runFixture(input?: { bothScripted?: boolean }): BenchmarkRun {
  const agentA = agentEvaluation("a", 8, 0, 0);
  const agentB = agentEvaluation("b", 0, 8, 0);
  const scriptedSide = input?.bothScripted === true ? "a" : "b";
  const matches: BenchmarkRun["matches"] = [];
  for (let index = 0; index < 8; index += 1) {
    matches.push(matchFixture(index % 2 === 0 ? "a" : "b", scriptedSide));
  }
  if (input?.bothScripted === true) {
    for (const match of matches) {
      match.result.providerSnapshots = [snapshot("mock"), snapshot("mock")];
    }
  }
  return {
    agentAName: "Astra",
    agentBName: "Baseline: opportunist",
    arena: { title: "Tillit", version: "1.0.0" },
    completedAt: "2026-10-25T10:02:00.000Z",
    createdAt: "2026-10-25T10:00:00.000Z",
    evaluation: { agentA, agentB, draws: 0, sampleCount: 8, sideBalance: { a: 4, b: 4 } },
    evaluatorVersion: "benchmark-side-swap-v1",
    id: "run_benchmark-rapport",
    matches,
    seed: "benchmark-rapport",
    trials: 8,
    usage: {},
  } as never as BenchmarkRun;
}

describe("baselinesammenligning i benchmarkrapporten", () => {
  it("viser vurderingen når serien ble kjørt mot scriptet baseline", () => {
    const html = createBenchmarkReportHtml(runFixture());
    expect(html).toContain("Baselinesammenligning");
    expect(html).toContain("Scriptet baseline");
    expect(html).toContain("Baseline: opportunist");
    expect(html).toContain("slår den scriptede baselinen");
    expect(html).toContain("agent-vs-scripted-baseline-v1");
    expect(html).toContain("Nullhypotesen er en 50 % seiersrate");
  });

  it("utelater seksjonen når ingen part er en scriptet baseline", () => {
    const html = createBenchmarkReportHtml(runFixture({ bothScripted: true }));
    expect(html).not.toContain("Baselinesammenligning");
  });

  it("lager en gyldig PDF med baselinesammenligningen", async () => {
    const pdf = await createBenchmarkReportPdf(runFixture());
    expect(new TextDecoder().decode(pdf.slice(0, 5))).toBe("%PDF-");
    expect(pdf.byteLength).toBeGreaterThan(500);
  });
});
