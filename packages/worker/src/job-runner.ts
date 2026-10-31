import {
  createAgentSnapshot,
  createGenome,
  createMemorySnapshot,
} from "@ai-lab/agents";
import { benchmarkRunId, runBenchmark } from "@ai-lab/benchmark";
import type { EvolutionJob, LaboratoryRepository } from "@ai-lab/db";
import {
  AgentSnapshotSchema,
  BenchmarkRequestSchema,
  BenchmarkRunSchema,
  DuelResultSchema,
  MemorySnapshotSchema,
  createDeterministicId,
  type AgentSnapshot,
} from "@ai-lab/domain";
import {
  compactEvolutionResult,
  EvolutionRequestSchema,
  resolveEvolutionArena,
  runEvolution,
  EvolutionMutationSchema,
  type EvolutionRequest,
  type EvolutionMutation,
} from "@ai-lab/evolution";
import { readFileSync } from "node:fs";
import { createEnvironmentProviderRegistry } from "@ai-lab/providers";
import { ensureArenaPluginCatalogFromEnvironment } from "@ai-lab/arena";

ensureArenaPluginCatalogFromEnvironment({
  environment: process.env,
  readTextFile: (path: string) => readFileSync(path, "utf8"),
});

function compactHash(value: string): string {
  let hash = 0xcbf29ce484222325n;
  for (const character of value) {
    hash ^= BigInt(character.charCodeAt(0));
    hash = BigInt.asUintN(64, hash * 0x100000001b3n);
  }
  return hash.toString(16).padStart(16, "0");
}

function createFreshSnapshot(input: {
  index: number;
  jobId: string;
  model: EvolutionRequest["defaultModel"];
}): AgentSnapshot {
  const agentId = createDeterministicId(
    "agent",
    compactHash(`${input.jobId}-initial-slot-${input.index}`),
  );
  const genome = createGenome({
    communicationPolicy:
      "Snakk i førsteperson, reager på siste faktiske replikk og unngå standardfraser.",
    generation: 0,
    objectives: ["Maksimer robust poengsum på tvers av motstandere og forseglede seeds."],
    parentIds: [],
    riskProfile: 0.15 + ((input.index * 17) % 70) / 100,
    soul: "# SOUL.md\n\nBygg tillit med konkrete løfter, men gjengjeld dokumentert svik proporsjonalt.\n",
  });
  return createAgentSnapshot({
    agentId,
    genome,
    memory: createMemorySnapshot(agentId, 8_000),
    modelId: input.model.modelId,
    name: `Evolution-kandidat ${input.index + 1}`,
    providerId: input.model.providerId,
    status: "active",
    strategy: "adaptive",
  });
}

function cloneSnapshotForSlot(input: {
  index: number;
  jobId: string;
  model: EvolutionRequest["defaultModel"];
  source: AgentSnapshot;
}): AgentSnapshot {
  const agentId = createDeterministicId(
    "agent",
    compactHash(`${input.jobId}-clone-${input.index}-${input.source.id}`),
  );
  const memory = MemorySnapshotSchema.parse({
    ...input.source.memory,
    agentId,
    id: createDeterministicId(
      "memory",
      compactHash(`${input.source.memory.id}-${agentId}`),
    ),
    parentId: input.source.memory.id,
  });
  return createAgentSnapshot({
    agentId,
    genome: input.source.genome,
    memory,
    modelId: input.model.modelId,
    name: `${input.source.name} · variant ${input.index + 1}`.slice(0, 60),
    parentSnapshotIds: [input.source.id],
    providerId: input.model.providerId,
    status: "active",
    strategy: input.source.strategy,
  });
}

async function resolvePopulation(
  repository: LaboratoryRepository,
  jobId: string,
  request: EvolutionRequest,
): Promise<AgentSnapshot[]> {
  const overrides = new Map(request.slotOverrides.map((override) => [override.index, override]));
  const usedAgentIds = new Set<string>();
  const usedSnapshotIds = new Set<string>();
  const population: AgentSnapshot[] = [];
  for (let index = 0; index < request.populationSize; index += 1) {
    const override = overrides.get(index);
    const requestedModel = override?.model ?? request.defaultModel;
    if (override?.agentId === undefined) {
      population.push(createFreshSnapshot({ index, jobId, model: requestedModel }));
      continue;
    }
    const source = await repository.getAgentSnapshot(override.agentId, override.snapshotId);
    if (source === null) {
      throw new Error(`Lagret agent ${override.agentId} finnes ikke for plass ${index + 1}`);
    }
    if (source.providerId === "mock" && override.model === undefined) {
      throw new Error(`Agentplassen ${index + 1} bruker en scripted baseline; velg en ekte modell`);
    }
    const model = override.model ?? {
      modelId: source.modelId,
      providerId: source.providerId as "nvidia-nim" | "opencode-zen",
    };
    const mustClone =
      usedAgentIds.has(source.agentId) ||
      usedSnapshotIds.has(source.id) ||
      model.modelId !== source.modelId ||
      model.providerId !== source.providerId;
    const snapshot = mustClone
      ? cloneSnapshotForSlot({ index, jobId, model, source })
      : source;
    usedAgentIds.add(source.agentId);
    usedSnapshotIds.add(source.id);
    population.push(snapshot);
  }
  return population;
}

export type JobRunnerOptions = {
  /** Kilde til worker-ID-en som brukes i lease- og heartbeat-kall. */
  workerId: string;
};

export type JobRunner = {
  /** True når workeren har fått stoppsignal og skal avslutte etter jobben. */
  isStopping(): boolean;
  /** Avbryter en pågående jobb uten å markere den som feilet. */
  stop(reason: string): void;
  /** Kjører én jobb fra køen med lease, heartbeat, resume og feilhåndtering. */
  run(repository: LaboratoryRepository, job: EvolutionJob<unknown>): Promise<void>;
};

/**
 * Kjører køjobber med lease og heartbeat. Funksjonen er skilt fra selve
 * worker-loopen slik at den kan testes uten å starte en langlivet prosess.
 */
export function createJobRunner(options: JobRunnerOptions): JobRunner {
  const { workerId } = options;
  let stopping = false;
  let activeRunController: AbortController | null = null;

  async function runBenchmarkJob(
    repository: LaboratoryRepository,
    job: EvolutionJob<unknown>,
    assertLease: () => Promise<void>,
    startedAt: number,
  ): Promise<void> {
    const request = BenchmarkRequestSchema.parse(job.input);
    const registry = createEnvironmentProviderRegistry(process.env);
    const runId = benchmarkRunId(job.id);
    const controller = new AbortController();
    activeRunController = controller;
    const run = await runBenchmark({
      onDuel: async (duel) => {
        await assertLease();
        await repository.saveDuel(duel, {
          benchmarkRunId: runId,
          evolutionJobId: job.id,
        });
      },
      onProgress: async (progress) => {
        if (!(await repository.updateEvolutionProgress(job.id, workerId, progress))) {
          throw new Error(`Worker-leasen for ${job.id} gikk tapt under fremdriftslagring`);
        }
      },
      registry,
      request,
      resumeStore: {
        loadDuel: async (stepId) => {
          const step = await repository.getEvolutionStep(job.id, stepId, "duel");
          return step === null ? null : DuelResultSchema.parse(step.payload);
        },
        saveDuel: async (stepId, duel) => {
          await assertLease();
          await repository.saveEvolutionStep(job.id, stepId, "duel", duel);
        },
      },
      runNonce: job.id,
      signal: controller.signal,
    });
    await assertLease();
    await repository.saveBenchmarkRun(run);
    if (!(await repository.completeEvolution(job.id, workerId, BenchmarkRunSchema.parse(run)))) {
      throw new Error(`Worker-leasen for ${job.id} gikk tapt før fullføring`);
    }
    console.log(
      JSON.stringify({
        durationMs: Date.now() - startedAt,
        jobId: job.id,
        kind: "benchmark",
        level: "info",
        message: "benchmark-job-complete",
        trials: run.trials,
        workerId,
      }),
    );
  }

  async function runEvolutionJob(
    repository: LaboratoryRepository,
    job: EvolutionJob<unknown>,
    assertLease: () => Promise<void>,
    startedAt: number,
    codeCommit: string,
  ): Promise<void> {
    const request = EvolutionRequestSchema.parse(job.input);
    const storedPopulation = await repository.getEvolutionStep<unknown>(
      job.id,
      "initial-population",
      "population",
    );
    const population =
      storedPopulation === null
        ? await resolvePopulation(repository, job.id, request)
        : AgentSnapshotSchema.array().min(10).max(100).parse(storedPopulation.payload);
    if (storedPopulation === null) {
      await repository.saveEvolutionStep(job.id, "initial-population", "population", population);
    }
    const storedIncumbent = await repository.getEvolutionStep<unknown>(
      job.id,
      "holdout-incumbent",
      "population",
    );
    const incumbent =
      storedIncumbent === null
        ? await repository.getLatestChampionSnapshot()
        : AgentSnapshotSchema.nullable().parse(storedIncumbent.payload);
    if (storedIncumbent === null) {
      await repository.saveEvolutionStep(job.id, "holdout-incumbent", "population", incumbent);
    }
    for (const snapshot of population) await repository.saveAgentSnapshot(snapshot);
    const registry = createEnvironmentProviderRegistry(process.env, { includeMock: false });
    const configuredConcurrency = Number(process.env.WORKER_CONCURRENCY ?? 2);
    const workerConcurrency = Number.isInteger(configuredConcurrency)
      ? Math.max(1, Math.min(8, configuredConcurrency))
      : 2;
    const controller = new AbortController();
    activeRunController = controller;
    const arena = resolveEvolutionArena(request);
    const result = await runEvolution({
      arenaSpec: arena,
      codeCommit,
      concurrency: Math.min(request.concurrency, workerConcurrency),
      generationCount: request.generationCount,
      holdoutTrials: request.holdoutTrials,
      ...(incumbent === null ? {} : { incumbent }),
      mutationModel: request.mutationModel,
      onDuel: async (duel, context) => {
        await assertLease();
        await repository.saveDuel(duel, {
          evolutionJobId: job.id,
          evolutionStepId: context.stepId,
          generationNumber: context.generationNumber,
        });
      },
      onDuelEvent: async (event, context) => {
        await repository.saveEvolutionFeedEvent(job.id, context.stepId, context.generationNumber, event);
      },
      onMutation: async (mutation, { runId }) => {
        await assertLease();
        await repository.saveAgentSnapshot(mutation.child);
        await repository.saveLineage(runId, [mutation.lineage]);
      },
      onProgress: async (progress) => {
        if (!(await repository.updateEvolutionProgress(job.id, workerId, progress))) {
          throw new Error(`Worker-leasen for ${job.id} gikk tapt under fremdriftslagring`);
        }
      },
      onProviderSnapshot: async (snapshot, { runId }) => {
        await assertLease();
        await repository.saveProviderSnapshot(runId, snapshot);
      },
      onRetired: async (agent) => {
        await assertLease();
        await repository.updateAgentStatus(agent.agentId, "retired");
      },
      population,
      registry,
      resumeStore: {
        loadDuel: async (stepId) => {
          const step = await repository.getEvolutionStep(job.id, stepId, "duel");
          return step === null ? null : DuelResultSchema.parse(step.payload);
        },
        loadMutation: async (stepId) => {
          const step = await repository.getEvolutionStep(job.id, stepId, "mutation");
          return step === null
            ? null
            : (EvolutionMutationSchema.parse(step.payload) as EvolutionMutation);
        },
        saveDuel: async (stepId, duel) => {
          await assertLease();
          await repository.saveEvolutionStep(job.id, stepId, "duel", duel);
        },
        saveMutation: async (stepId, mutation) => {
          await assertLease();
          await repository.saveEvolutionStep(job.id, stepId, "mutation", mutation);
        },
      },
      runNonce: job.id,
      seed: request.seed,
      signal: controller.signal,
      trialsPerCandidate: request.trialsPerCandidate,
    });
    await assertLease();
    if (result.championDecision.promoted) {
      await repository.updateAgentStatus(result.winner.agentId, "champion");
    }
    if (!(await repository.completeEvolution(job.id, workerId, compactEvolutionResult(result)))) {
      throw new Error(`Worker-leasen for ${job.id} gikk tapt før fullføring`);
    }
    console.log(
      JSON.stringify({
        durationMs: Date.now() - startedAt,
        jobId: job.id,
        kind: "evolution",
        level: "info",
        message: "evolution-job-complete",
        promoted: result.championDecision.promoted,
        totalDuels: result.totalDuels,
        workerId,
      }),
    );
  }

  return {
    isStopping() {
      return stopping;
    },
    stop(reason: string) {
      stopping = true;
      activeRunController?.abort(new Error(reason));
    },
    async run(repository, job) {
      const startedAt = Date.now();
      let heartbeatPromise: Promise<void> | null = null;
      let leaseError: Error | null = null;
      const heartbeat = (): Promise<void> => {
        if (leaseError !== null) return Promise.resolve();
        if (heartbeatPromise !== null) return heartbeatPromise;
        heartbeatPromise = (async () => {
          try {
            if (!(await repository.heartbeatEvolution(job.id, workerId))) {
              leaseError = new Error(
                `Worker-leasen for ${job.id} tilhører ikke lenger ${workerId}`,
              );
            }
          } catch (error) {
            leaseError =
              error instanceof Error ? error : new Error("Heartbeat til køen feilet");
          }
        })().finally(() => {
          heartbeatPromise = null;
        });
        return heartbeatPromise;
      };
      const assertLease = async () => {
        if (leaseError !== null) throw leaseError;
        await heartbeat();
        if (leaseError !== null) throw leaseError;
      };
      const heartbeatTimer = setInterval(() => void heartbeat(), 20_000);
      console.log(
        JSON.stringify({
          jobId: job.id,
          kind: job.kind,
          level: "info",
          message: "job-start",
          workerId,
        }),
      );
      try {
        await assertLease();
        if (job.kind === "benchmark") {
          await runBenchmarkJob(repository, job, assertLease, startedAt);
          return;
        }
        await runEvolutionJob(
          repository,
          job,
          assertLease,
          startedAt,
          process.env.RENDER_GIT_COMMIT?.trim() ||
            process.env.VERCEL_GIT_COMMIT_SHA?.trim() ||
            process.env.GIT_COMMIT?.trim() ||
            "working-tree",
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : "Ukjent jobbfeil";
        const interrupted = stopping || activeRunController?.signal.aborted === true;
        const failureRecorded = interrupted
          ? await repository.releaseEvolution(job.id, workerId)
          : await repository.failEvolution(job.id, workerId, message);
        console.error(
          JSON.stringify({
            durationMs: Date.now() - startedAt,
            error: message,
            failureRecorded,
            jobId: job.id,
            kind: job.kind,
            level: "error",
            message: interrupted ? "job-released" : "job-failed",
            workerId,
          }),
        );
      } finally {
        clearInterval(heartbeatTimer);
        activeRunController = null;
      }
    },
  };
}
