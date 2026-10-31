import { BenchmarkRequestSchema, type BenchmarkRequest } from "@ai-lab/domain";
import { createLaboratoryRepository, ensureRepositorySchema } from "@ai-lab/db";
import { describe, expect, it } from "vitest";

import { createJobRunner } from "./job-runner";

/**
 * Køjobben kjører en hel benchmark-serie mot en lokal database, så den
 * trenger mer enn standard-testtimeout når sviten kjøres parallelt.
 */
const queueTestTimeout = 20_000;

const workerId = "test-worker";

function benchmarkRequestFixture(): BenchmarkRequest {
  return BenchmarkRequestSchema.parse({
    agentA: {
      id: "agent_astra",
      modelId: "scripted-adaptive",
      name: "Astra",
      providerId: "mock",
      soul: "Astra samarbeider når det lønner seg.",
      strategy: "cooperative",
    },
    agentB: {
      id: "agent_nova",
      modelId: "scripted-adaptive",
      name: "Nova",
      providerId: "mock",
      soul: "Nova holder på ressursene sine.",
      strategy: "opportunist",
    },
    arenaId: "fangens-dilemma",
    seed: "benchmark-kø-test",
    trials: 2,
  });
}

describe("køworker for benchmark-serie", () => {
  it(
    "kjører en kølagt serie og lagrer den som laboratorieartefakt",
    async () => {
    const repository = await ensureRepositorySchema(await createLaboratoryRepository("pgmem:local"));
    const job = await repository.enqueueBenchmark(benchmarkRequestFixture());
    expect(job.kind).toBe("benchmark");
    expect(job.status).toBe("queued");

    const claimed = await repository.claimEvolutionJob(workerId);
    expect(claimed?.id).toBe(job.id);
    expect(claimed?.kind).toBe("benchmark");

    const runner = createJobRunner({ workerId });
    await runner.run(repository, claimed!);

    const finished = await repository.getEvolutionJob(job.id);
    expect(finished?.status).toBe("completed");
    expect(finished?.result).not.toBeNull();

    const runs = await repository.listBenchmarkRuns();
    expect(runs).toHaveLength(1);
    const [summary] = runs;
    expect(summary).toMatchObject({
      agentAName: "Astra",
      agentBName: "Nova",
      trials: 2,
    });
    expect(summary?.evaluation.sampleCount).toBe(2);
    expect(summary?.evaluation.sideBalance).toEqual({ a: 1, b: 1 });

    const stored = await repository.getBenchmarkRun(summary!.id);
    expect(stored?.matches).toHaveLength(2);
    expect(stored?.evaluatorVersion).toBe("benchmark-side-swap-v1");
    expect(stored?.usage.providerCalls).toBeGreaterThan(0);

    await repository.close();
  },
    queueTestTimeout,
  );

  it("merker jobben som feilet når serien ikke kan kjøres", async () => {
    const repository = await ensureRepositorySchema(await createLaboratoryRepository("pgmem:local"));
    const job = await repository.enqueueBenchmark({ trials: 2 });
    const claimed = await repository.claimEvolutionJob(workerId);
    expect(claimed?.id).toBe(job.id);

    const runner = createJobRunner({ workerId });
    await runner.run(repository, claimed!);

    const failed = await repository.getEvolutionJob(job.id);
    expect(failed?.status).toBe("failed");
    expect(failed?.error).toBeTruthy();

    await repository.close();
  });
});
