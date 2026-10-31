import {
  AgentFilePathSchema,
  AgentSnapshotSchema,
  ConfidenceIntervalSchema,
  EntityIdSchema,
  ExperimentSchema,
  ProviderSnapshotSchema,
  RunSchema,
} from "@ai-lab/domain";
import { z } from "zod";

import type { StoredEvolutionResult } from "./evolution";

const FitnessVectorSchema = z
  .object({
    averageMargin: z.number(),
    consistency: z.number(),
    lossRate: z.number(),
    winRate: z.number(),
  })
  .strict();

const CandidateProvenanceV1Schema = z
  .object({
    arenaVersion: z.string().min(1),
    evaluatorVersion: z.literal("fitness-vector-v1"),
    genomeId: z.string().min(1),
    modelId: z.string().min(1),
    providerId: z.enum(["mock", "nvidia-nim", "opencode-zen"]),
    seeds: z.array(z.string()),
  })
  .strict();

const CandidateProvenanceV2Schema = z
  .object({
    arenaVersion: z.string().min(1),
    evaluatorVersion: z.literal("fitness-vector-v2"),
    genomeId: z.string().min(1),
    modelId: z.string().min(1),
    opponentSnapshotIds: z.array(EntityIdSchema).min(1),
    providerId: z.enum(["mock", "nvidia-nim", "opencode-zen"]),
    seeds: z.array(z.string()),
  })
  .strict()
  .superRefine((provenance, context) => {
    if (provenance.opponentSnapshotIds.length !== provenance.seeds.length) {
      context.addIssue({
        code: "custom",
        message: "Hver evalueringseed må ha nøyaktig én motstandersnapshot-ID",
        path: ["opponentSnapshotIds"],
      });
    }
  });

const CandidateProvenanceSchema = z.discriminatedUnion("evaluatorVersion", [
  CandidateProvenanceV1Schema,
  CandidateProvenanceV2Schema,
]);

const CandidateEvaluationSummarySchema = z
  .object({
    agent: AgentSnapshotSchema,
    averageMargin: z.number(),
    draws: z.number().int().nonnegative(),
    fitness: z.number(),
    fitnessVector: FitnessVectorSchema,
    losses: z.number().int().nonnegative(),
    provenance: CandidateProvenanceSchema,
    sampleCount: z.number().int().positive(),
    winRate: z.number().min(0).max(1),
    winRateInterval: ConfidenceIntervalSchema,
    wins: z.number().int().nonnegative(),
  })
  .strict();

const ChampionDecisionSchema = z
  .object({
    arenaVersion: z.string().min(1),
    challengerSnapshotId: z.string().min(1),
    holdoutAverageMargin: z.number(),
    holdoutSampleCount: z.number().int().positive(),
    holdoutWinRate: z.number().min(0).max(1),
    holdoutWinRateInterval: ConfidenceIntervalSchema,
    incumbentSnapshotId: z.string().min(1),
    evaluatorVersion: z.literal("champion-holdout-v1"),
    promoted: z.boolean(),
    reasons: z.array(z.string()),
    seeds: z.array(z.string()),
  })
  .strict();

const GenerationSummarySchema = z
  .object({
    activePopulationSize: z.number().int().nonnegative(),
    bestFitness: z.number(),
    eliminatedCount: z.number().int().nonnegative(),
    generation: z.object({
      activeAgentIds: z.array(z.string()),
      id: z.string().min(1),
      number: z.number().int().nonnegative(),
      runId: z.string().min(1),
    }),
    meanFitness: z.number(),
    mutationCount: z.number().int().nonnegative(),
    survivorCount: z.number().int().nonnegative(),
  })
  .strict();

const MutationSummarySchema = z
  .object({
    changedFiles: z.array(AgentFilePathSchema),
    childAgentId: z.string().min(1),
    childSnapshotId: z.string().min(1),
    evidenceMatchIds: z.array(z.string()),
    lineageId: z.string().min(1),
    memoryWriteCount: z.number().int().nonnegative(),
    mutationOperator: z.enum([
      "compression",
      "counter_strategy",
      "crossover",
      "randomized",
      "reflection",
      "specialization",
    ]),
    parentSnapshotIds: z.array(z.string()),
    selfReflectionSummary: z.string(),
    stepId: z.string().min(1),
    summary: z.string(),
  })
  .strict();

const UsageSchema = z
  .object({
    inputTokens: z.number().int().nonnegative(),
    outputTokens: z.number().int().nonnegative(),
    providerCalls: z.number().int().nonnegative(),
    totalTokens: z.number().int().nonnegative(),
  })
  .strict();

/**
 * Runtime-kontrakt for det evolusjonsresultatet som ligger i databasen.
 * Uten denne ville resultatet blitt lest tilbake som `unknown` og kun
 * støttet av typene, ikke av valideringen.
 */
export const StoredEvolutionResultSchema = z
  .object({
    best: CandidateEvaluationSummarySchema,
    championDecision: ChampionDecisionSchema,
    completedAt: z.string().datetime({ offset: true }),
    estimatedProviderCalls: z.number().int().nonnegative(),
    experiment: ExperimentSchema,
    finalPopulationSize: z.literal(1),
    generations: z.array(GenerationSummarySchema),
    hallOfFameSnapshotIds: z.array(z.string()),
    lineageCount: z.number().int().nonnegative(),
    providerSnapshots: z.array(ProviderSnapshotSchema),
    recentMutations: z.array(MutationSummarySchema),
    run: RunSchema,
    totalDuels: z.number().int().nonnegative(),
    usage: UsageSchema,
    winner: AgentSnapshotSchema,
  })
  .strict();

export function parseStoredEvolutionResult(value: unknown): StoredEvolutionResult {
  return StoredEvolutionResultSchema.parse(value) as StoredEvolutionResult;
}
