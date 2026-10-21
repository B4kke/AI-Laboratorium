import { createAgentSnapshot, createGenome, createMemorySnapshot } from "@ai-lab/agents";
import { ProviderSnapshotSchema } from "@ai-lab/domain";
import { StoredEvolutionResultSchema, type StoredEvolutionResult } from "@ai-lab/evolution";
import { describe, expect, it } from "vitest";

import { createEvolutionReportHtml, createEvolutionReportPdf } from "./index";

function evolutionResultFixture(): StoredEvolutionResult {
  const agentId = "agent_rapport-380";
  const genome = createGenome({
    communicationPolicy: "Svar konkret.",
    generation: 3,
    objectives: ["Maksimer robust gevinst."],
    parentIds: [],
    riskProfile: 0.4,
    soul: "# SOUL.md\n\nJeg krever at ord holder.\n",
  });
  const agent = createAgentSnapshot({
    agentId,
    clock: () => new Date("2026-10-21T10:00:00.000Z"),
    genome,
    memory: createMemorySnapshot(agentId, 4_000, {
      clock: () => new Date("2026-10-21T10:00:00.000Z"),
      generation: 3,
    }),
    modelId: "nvidia/nemotron-test",
    name: "Agent 380",
    providerId: "nvidia-nim",
    status: "champion",
    strategy: "adaptive",
  });
  return StoredEvolutionResultSchema.parse({
    best: {
      agent,
      averageMargin: 1.25,
      draws: 0,
      fitness: 3.4,
      fitnessVector: { averageMargin: 1.25, consistency: 0.8, lossRate: 0, winRate: 0.5 },
      losses: 1,
      provenance: {
        arenaVersion: "1.0.0",
        evaluatorVersion: "fitness-vector-v1",
        genomeId: genome.id,
        modelId: "nvidia/nemotron-test",
        providerId: "nvidia-nim",
        seeds: ["seed-0", "seed-1"],
      },
      sampleCount: 2,
      winRate: 0.5,
      winRateInterval: { confidence: 0.95, lower: 0.0945, upper: 0.9055 },
      wins: 1,
    },
    championDecision: {
      arenaVersion: "1.0.0",
      challengerSnapshotId: agent.id,
      holdoutAverageMargin: 0.75,
      holdoutSampleCount: 4,
      holdoutWinRate: 0.75,
      holdoutWinRateInterval: { confidence: 0.95, lower: 0.3021, upper: 0.9549 },
      incumbentSnapshotId: "agent_rapport-379",
      evaluatorVersion: "champion-holdout-v1",
      promoted: true,
      reasons: ["Alle forhåndsdefinerte holdout-krav er oppfylt."],
      seeds: ["holdout-0", "holdout-1", "holdout-2", "holdout-3"],
    },
    completedAt: "2026-10-21T12:00:00.000Z",
    estimatedProviderCalls: 120,
    experiment: {
      arenaVersion: "1.0.0",
      createdAt: "2026-10-21T10:00:00.000Z",
      id: "experiment_rapport",
      name: "Evolusjon i Fangens dilemma",
      status: "completed",
    },
    finalPopulationSize: 1,
    generations: [
      {
        activePopulationSize: 10,
        bestFitness: 3.4,
        eliminatedCount: 6,
        generation: {
          activeAgentIds: [agent.agentId],
          id: "generation_rapport-0",
          number: 0,
          runId: "run_rapport",
        },
        meanFitness: 1.2,
        mutationCount: 4,
        survivorCount: 4,
      },
    ],
    hallOfFameSnapshotIds: [agent.id],
    lineageCount: 9,
    providerSnapshots: [
      ProviderSnapshotSchema.parse({
        capturedAt: "2026-10-21T10:00:00.000Z",
        endpointFamily: "chat-completions",
        freeClassification: "confirmed-free",
        id: "provider_rapport-nemotron",
        modelId: "nvidia/nemotron-test",
        providerId: "nvidia-nim",
        supportsStructuredOutput: true,
        supportsTools: true,
      }),
    ],
    recentMutations: [
      {
        changedFiles: ["SOUL.md", "policy.md"],
        childAgentId: agent.agentId,
        childSnapshotId: agent.id,
        evidenceMatchIds: ["match_rapport-0"],
        lineageId: "lineage_rapport-0",
        memoryWriteCount: 2,
        mutationOperator: "reflection",
        parentSnapshotIds: ["agent_rapport-380"],
        selfReflectionSummary: "Jeg lærer at løfter må holdes.",
        stepId: "mutation-0",
        summary: "SOUL.md ble skjerpet mot opportunistiske motstandere.",
      },
    ],
    run: {
      codeCommit: "abc1234",
      experimentId: "experiment_rapport",
      id: "run_rapport",
      seed: "evolusjon-2026",
      status: "completed",
    },
    totalDuels: 14,
    usage: { inputTokens: 4_000, outputTokens: 1_200, providerCalls: 121, totalTokens: 5_200 },
    winner: agent,
  }) as StoredEvolutionResult;
}

describe("evolusjonsrapporter", () => {
  it("viser champion, generasjoner, mutasjoner og begrensning", () => {
    const html = createEvolutionReportHtml(evolutionResultFixture());
    expect(html).toContain("Evolusjon i Fangens dilemma");
    expect(html).toContain("Promotert");
    expect(html).toContain("Agent 380");
    expect(html).toContain("champion-holdout-v1");
    expect(html).toContain("reflection");
    expect(html).toContain("nvidia/nemotron-test");
    expect(html).toContain("én god kamp er aldri nok");
  });

  it("lager en gyldig PDF", async () => {
    const pdf = await createEvolutionReportPdf(evolutionResultFixture());
    expect(new TextDecoder().decode(pdf.slice(0, 5))).toBe("%PDF-");
    expect(pdf.byteLength).toBeGreaterThan(500);
  });
});
