import { getBuiltInArena } from "@ai-lab/arena";
import {
  BenchmarkRequestSchema,
  ProviderSnapshotSchema,
  createDeterministicId,
  type BenchmarkRequest,
  type DuelResult,
  type ProviderSnapshot,
} from "@ai-lab/domain";
import {
  ProviderRegistry,
  type DecisionRequest,
  type DecisionResult,
  type ModelProvider,
} from "@ai-lab/providers";
import { describe, expect, it } from "vitest";

import { benchmarkRunId, estimateBenchmarkProviderCalls, runBenchmark } from "./index";

const fixedClock = () => new Date("2026-10-21T10:00:00.000Z");

/**
 * Scripted baseline som alltid velger den første handlingen. Den gir
 * forutsigbare poeng, slik at testen kan kontrollere at sidebytting faktisk
 * endrer hvem som får hvilken rolle.
 */
class DeterministicProvider implements ModelProvider {
  readonly id = "mock" as const;
  decisionCalls = 0;

  async captureSnapshot(modelId: string): Promise<ProviderSnapshot> {
    return ProviderSnapshotSchema.parse({
      capturedAt: fixedClock().toISOString(),
      endpointFamily: "local-scripted",
      freeClassification: "confirmed-free",
      id: createDeterministicId("provider", `${this.id}-${modelId}`),
      modelId,
      providerId: this.id,
      supportsStructuredOutput: true,
      supportsTools: false,
      supportsVision: false,
    });
  }

  async health() {
    return { message: "Testprovider er klar", status: "available" as const };
  }

  async listModels() {
    return [
      {
        displayName: "Scripted adaptive",
        endpointFamily: "local-scripted" as const,
        freeClassification: "confirmed-free" as const,
        id: "scripted-adaptive",
        providerId: this.id,
        supportsStructuredOutput: true,
        supportsTools: false,
        supportsVision: false,
      },
    ];
  }

  async generateDecision(request: DecisionRequest): Promise<DecisionResult> {
    this.decisionCalls += 1;
    const action = request.allowedActions[0];
    if (action === undefined) throw new Error("Testprovideren mangler handling");
    return {
      finishReason: "stop",
      latencyMs: 1,
      modelId: request.modelId,
      providerId: this.id,
      trace: {
        actionId: action.id,
        confidence: 0.5,
        goal: "Test",
        message: `${request.actorName} velger ${action.id}.`,
        observation: "Testobservasjon",
        rationale: "Scriptet velger alltid den første handlingen.",
      },
      usage: { inputTokens: 10, outputTokens: 5, requestCount: 1, totalTokens: 15 },
    };
  }
}

function requestFixture(overrides: Partial<BenchmarkRequest> = {}): BenchmarkRequest {
  return BenchmarkRequestSchema.parse({
    agentA: {
      id: "agent_astra",
      modelId: "scripted-adaptive",
      name: "Astra",
      providerId: "mock",
      soul: "Astra handler etter første handling.",
      strategy: "cooperative",
    },
    agentB: {
      id: "agent_nova",
      modelId: "scripted-adaptive",
      name: "Nova",
      providerId: "mock",
      soul: "Nova handler etter første handling.",
      strategy: "opportunist",
    },
    arenaId: "fangens-dilemma",
    seed: "benchmark-test",
    trials: 4,
    ...overrides,
  });
}

function registry(provider = new DeterministicProvider()): ProviderRegistry {
  return new ProviderRegistry([provider]);
}

describe("benchmark-motoren", () => {
  it("kjører en serie med automatisk sidebytte", async () => {
    const run = await runBenchmark({
      clock: fixedClock,
      registry: registry(),
      request: requestFixture(),
      runNonce: "jobb-1",
    });

    expect(run.matches).toHaveLength(4);
    expect(run.matches.map(({ agentASide }) => agentASide)).toEqual(["a", "b", "a", "b"]);
    expect(run.evaluation.sampleCount).toBe(4);
    expect(run.evaluation.sideBalance).toEqual({ a: 2, b: 2 });
    expect(run.trials).toBe(4);
    expect(run.evaluatorVersion).toBe("benchmark-side-swap-v1");
    expect(run.id).toBe(benchmarkRunId("jobb-1"));
    expect(run.arena.id).toBe(getBuiltInArena("fangens-dilemma")?.id);
    const arena = getBuiltInArena("fangens-dilemma");
    expect(run.usage.providerCalls).toBe(4 * (arena?.rounds ?? 0) * 2);
  });

  it("gir deterministisk ID og seed per kamp", async () => {
    const run = await runBenchmark({
      clock: fixedClock,
      registry: registry(),
      request: requestFixture(),
      runNonce: "jobb-2",
    });
    expect(run.matches.map(({ result }) => result.seed)).toEqual([
      "benchmark-test-trial-0",
      "benchmark-test-trial-1",
      "benchmark-test-trial-2",
      "benchmark-test-trial-3",
    ]);
    expect(new Set(run.matches.map(({ result }) => result.matchId)).size).toBe(4);
  });

  it("gjenbruker lagrede dueller ved resume", async () => {
    const stored = new Map<string, DuelResult>();
    const provider = new DeterministicProvider();
    const first = await runBenchmark({
      clock: fixedClock,
      registry: registry(provider),
      request: requestFixture(),
      resumeStore: {
        loadDuel: async (stepId) => stored.get(stepId) ?? null,
        saveDuel: async (stepId, duel) => {
          stored.set(stepId, duel);
        },
      },
      runNonce: "jobb-3",
    });
    expect(stored.size).toBe(4);
    const callsAfterFirstRun = provider.decisionCalls;

    const second = await runBenchmark({
      clock: fixedClock,
      registry: registry(provider),
      request: requestFixture(),
      resumeStore: {
        loadDuel: async (stepId) => stored.get(stepId) ?? null,
        saveDuel: async (stepId, duel) => {
          stored.set(stepId, duel);
        },
      },
      runNonce: "jobb-3",
    });

    expect(provider.decisionCalls).toBe(callsAfterFirstRun);
    expect(second.matches.map(({ result }) => result.matchId)).toEqual(
      first.matches.map(({ result }) => result.matchId),
    );
    expect(second.evaluation).toEqual(first.evaluation);
  });

  it("avviser et oddetall antall dueller", () => {
    expect(() => BenchmarkRequestSchema.parse(requestFixture({ trials: 3 }))).toThrow();
  });

  it("estimerer providerkall fra antall dueller og runder", () => {
    expect(estimateBenchmarkProviderCalls(4, 6)).toBe(48);
    expect(estimateBenchmarkProviderCalls(0, 6)).toBe(0);
  });
});
