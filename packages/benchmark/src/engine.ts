import { assertValidArenaSpec, resolveArenaById, runDuel } from "@ai-lab/arena";
import {
  BenchmarkRequestSchema,
  BenchmarkRunSchema,
  createDeterministicId,
  type ArenaSpec,
  type BenchmarkMatch,
  type BenchmarkRequest,
  type BenchmarkRun,
  type DuelResult,
  type DuelUsage,
  type EntityId,
} from "@ai-lab/domain";
import { evaluateBenchmark } from "@ai-lab/evaluation";
import type { ProviderRegistry } from "@ai-lab/providers";

export type BenchmarkPhase = "completed" | "running";

export type BenchmarkProgress = {
  completedDuels: number;
  message: string;
  phase: BenchmarkPhase;
  totalDuels: number;
};

export type BenchmarkDuelContext = {
  agentASide: "a" | "b";
  index: number;
  total: number;
};

export type BenchmarkResumeStore = {
  loadDuel(stepId: string): Promise<DuelResult | null>;
  saveDuel(stepId: string, duel: DuelResult): Promise<void>;
};

export type RunBenchmarkInput = {
  clock?: () => Date;
  onDuel?: (duel: DuelResult, context: BenchmarkDuelContext) => Promise<void> | void;
  onProgress?: (progress: BenchmarkProgress) => Promise<void> | void;
  registry: ProviderRegistry;
  request: BenchmarkRequest;
  resumeStore?: BenchmarkResumeStore;
  runNonce: string;
  signal?: AbortSignal;
};

function compactHash(value: string): string {
  let hash = 0xcbf29ce484222325n;
  for (const character of value) {
    hash ^= BigInt(character.charCodeAt(0));
    hash = BigInt.asUintN(64, hash * 0x100000001b3n);
  }
  return hash.toString(16).padStart(16, "0");
}

function throwIfAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted === true) {
    throw signal.reason instanceof Error ? signal.reason : new Error("Benchmark-kjøringen ble avbrutt");
  }
}

function resolveArena(request: BenchmarkRequest): ArenaSpec {
  if (request.arenaSpec !== undefined) return assertValidArenaSpec(request.arenaSpec);
  const arena =
    request.arenaId === undefined ? undefined : resolveArenaById(request.arenaId);
  if (arena === undefined) throw new Error(`Ukjent arena: ${request.arenaId ?? "ingen"}`);
  return assertValidArenaSpec(arena);
}

function trialSeed(seed: string, index: number): string {
  return `${seed}-trial-${index}`;
}

function trialStepId(runNonce: string, index: number): string {
  return `trial-${index}-${compactHash(`${runNonce}-${index}`)}`;
}

/**
 * Deterministisk ID for en benchmark-run. Gjør at duellene kan knyttes til
 * runden før serien er ferdig, og at samme jobb-ID alltid gir samme run-ID.
 */
export function benchmarkRunId(runNonce: string): EntityId {
  return createDeterministicId("run", compactHash(`benchmark-${runNonce}`));
}

function addUsage(target: DuelUsage, usage: DuelUsage): void {
  if (usage.inputTokens !== undefined) {
    target.inputTokens = (target.inputTokens ?? 0) + usage.inputTokens;
  }
  if (usage.outputTokens !== undefined) {
    target.outputTokens = (target.outputTokens ?? 0) + usage.outputTokens;
  }
  if (usage.providerCalls !== undefined) {
    target.providerCalls = (target.providerCalls ?? 0) + usage.providerCalls;
  }
  if (usage.totalTokens !== undefined) {
    target.totalTokens = (target.totalTokens ?? 0) + usage.totalTokens;
  }
}

/**
 * Kjører en Best-of-N-serie med automatisk sidebytte. Hver kamp får sin egen
 * seedet startverdi, slik at serien er reproduksjonbar og hver kamp kan
 * inspiseres enkeltvis. Resultatet er et selvstendig, persisterbart
 * laboratorieartefakt med evaluatorversjon, usikkerhetsintervall og full
 * proveniens.
 */
export async function runBenchmark(input: RunBenchmarkInput): Promise<BenchmarkRun> {
  const request = BenchmarkRequestSchema.parse(input.request);
  const clock = input.clock ?? (() => new Date());
  const startedAt = clock();
  const arena = resolveArena(request);
  const total = request.trials;
  const matches: BenchmarkMatch[] = [];
  const usage: DuelUsage = {};

  for (let index = 0; index < total; index += 1) {
    throwIfAborted(input.signal);
    const agentASide: "a" | "b" = index % 2 === 1 ? "b" : "a";
    const stepId = trialStepId(input.runNonce, index);
    const stored = await input.resumeStore?.loadDuel(stepId);
    const result =
      stored === null || stored === undefined
        ? await runDuel(
            {
              agentA: request.agentA,
              agentB: request.agentB,
              ...(request.arenaSpec === undefined
                ? { arenaId: request.arenaId }
                : { arenaSpec: request.arenaSpec }),
              seed: trialSeed(request.seed, index),
              swapSides: agentASide === "b",
            },
            input.registry,
            {
              matchId: createDeterministicId("match", compactHash(`${input.runNonce}-${index}`)),
              ...(input.signal === undefined ? {} : { signal: input.signal }),
            },
          )
        : stored;
    if (stored === null || stored === undefined) {
      await input.resumeStore?.saveDuel(stepId, result);
    }
    matches.push({ agentASide, result });
    addUsage(usage, result.usage);
    await input.onDuel?.(result, { agentASide, index, total });
    await input.onProgress?.({
      completedDuels: index + 1,
      message: `Serie: ${index + 1} av ${total} dueller fullført`,
      phase: index + 1 === total ? "completed" : "running",
      totalDuels: total,
    });
  }

  const evaluation = evaluateBenchmark(matches);
  const run = BenchmarkRunSchema.parse({
    agentAName: request.agentA.name,
    agentBName: request.agentB.name,
    arena: matches[0]?.result.arena ?? arena,
    completedAt: clock().toISOString(),
    createdAt: startedAt.toISOString(),
    evaluatorVersion: "benchmark-side-swap-v1",
    evaluation,
    id: benchmarkRunId(input.runNonce),
    matches,
    seed: request.seed,
    trials: total,
    usage,
  });
  return run;
}

/**
 * Antall modellkall en serie antas å bruke. Hver duell gir begge agentene ett
 * kall per runde. Estimatet er informativt: brukerens valgte antall dueller er
 * stoppbetingelsen, ikke et budsjett.
 */
export function estimateBenchmarkProviderCalls(trials: number, arenaRounds: number): number {
  return Math.max(0, Math.trunc(trials)) * Math.max(0, Math.trunc(arenaRounds)) * 2;
}

export type { BenchmarkMatch, BenchmarkRequest, BenchmarkRun, EntityId };
