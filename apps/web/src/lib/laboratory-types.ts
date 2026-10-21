import type {
  AgentSnapshot,
  ArenaSpec,
  ArenaTemplate,
  BenchmarkRequest,
  BenchmarkRun,
  BenchmarkSummary,
  DuelResult,
  LineageEdge,
} from "@ai-lab/domain";
import type { AgentListItem, EvolutionFeedItem, EvolutionJob } from "@ai-lab/db";
import type { EvolutionRequest, StoredEvolutionResult } from "@ai-lab/evolution";
import type { ModelDescriptor, ProviderHealth, ProviderId } from "@ai-lab/providers";

export type AgentLibraryResponse = {
  agents: readonly AgentListItem[];
  persistence: "not-configured" | "postgres";
};

export type AgentDetailResponse = {
  agent: AgentListItem;
  history: readonly AgentSnapshot[];
  lineage: readonly LineageEdge[];
  snapshot: AgentSnapshot;
};

export type CreateAgentResponse = AgentDetailResponse;

export type DuelHistoryEntry = {
  agentAName: string;
  agentASide: "a" | "b";
  agentBName: string;
  result: DuelResult;
};

export type ArenaDraftResponse = {
  lintWarnings: readonly string[];
  originatingPrompt: string;
  source: "local-safe-designer" | "model";
  spec: ArenaSpec;
};

export type ArenaTemplateListResponse = {
  persistence: "not-configured" | "postgres";
  templates: readonly ArenaTemplate[];
};

export type CreateArenaTemplateResponse = {
  persistence: "postgres";
  template: ArenaTemplate;
};

export type EvolutionEnqueueResponse = {
  estimatedProviderCalls: number;
  job: EvolutionJob<EvolutionRequest, StoredEvolutionResult>;
};
export type EvolutionStatusResponse = {
  feed: readonly EvolutionFeedItem[];
  job: EvolutionJob<EvolutionRequest, StoredEvolutionResult>;
  reportToken?: string;
};

export type EvolutionJobsResponse = {
  jobs: readonly EvolutionJob<EvolutionRequest, StoredEvolutionResult>[];
};

export type ProviderCatalogEntry = {
  health: ProviderHealth;
  id: ProviderId;
  models: readonly ModelDescriptor[];
  name: string;
};

export type ProviderCatalogResponse = {
  providers: readonly ProviderCatalogEntry[];
};

export type BenchmarkEnqueueResponse = {
  estimatedProviderCalls: number;
  job: EvolutionJob<BenchmarkRequest, BenchmarkRun>;
};

export type BenchmarkStatusResponse = {
  job: EvolutionJob<BenchmarkRequest, BenchmarkRun>;
  reportToken?: string;
  run: BenchmarkRun | null;
};

export type BenchmarkListResponse = {
  jobs: readonly EvolutionJob<BenchmarkRequest, BenchmarkRun>[];
  runs: readonly BenchmarkSummary[];
};

export async function readApiResponse<T>(response: Response): Promise<T> {
  const body = (await response.json()) as T | { error?: string };
  if (!response.ok) {
    throw new Error(
      typeof body === "object" && body !== null && "error" in body && body.error
        ? body.error
        : `Tjenesten svarte ${response.status}`,
    );
  }
  return body as T;
}
