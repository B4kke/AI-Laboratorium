import { estimateBenchmarkProviderCalls } from "@ai-lab/benchmark";
import { getBuiltInArena } from "@ai-lab/arena";
import { BenchmarkRequestSchema } from "@ai-lab/domain";

import { getLaboratoryRepository } from "@/lib/server/database";
import {
  ApiInputError,
  assertRateLimit,
  handleApiRequest,
  readJsonBody,
} from "@/lib/server/http";
import {
  assertLaboratoryAccess,
  assertRemoteProviderAccess,
} from "@/lib/server/provider-access";
import { ensureInlineWorker } from "@/lib/server/inline-worker";
import { resolveBenchmarkAgentSnapshots } from "@/lib/server/saved-agents";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return handleApiRequest(request, "/api/benchmarks", async () => {
    assertRateLimit(request, "benchmark-liste", {
      globalLimit: 600,
      limit: 120,
      windowMs: 60_000,
    });
    assertLaboratoryAccess(request);
    const repository = await getLaboratoryRepository();
    const [jobs, runs] = await Promise.all([
      repository.listBenchmarkJobs(20),
      repository.listBenchmarkRuns(20),
    ]);
    return Response.json(
      { jobs, runs },
      { headers: { "Cache-Control": "no-store" } },
    );
  });
}

export function POST(request: Request) {
  return handleApiRequest(request, "/api/benchmarks", async () => {
    assertRateLimit(request, "benchmark-kølegging", {
      globalLimit: 40,
      limit: 10,
      windowMs: 60_000,
    });
    assertLaboratoryAccess(request);
    const parsed = BenchmarkRequestSchema.parse(await readJsonBody(request, 128_000));
    const benchmarkRequest = await resolveBenchmarkAgentSnapshots(parsed);
    const arena =
      benchmarkRequest.arenaSpec ?? getBuiltInArena(benchmarkRequest.arenaId ?? "");
    if (arena === undefined) throw new ApiInputError("Ukjent innebygd arena");

    const remoteProviders = [
      benchmarkRequest.agentA.providerId,
      benchmarkRequest.agentB.providerId,
    ].filter((providerId) => providerId !== "mock");
    for (const providerId of new Set(remoteProviders)) {
      assertRemoteProviderAccess(request, providerId);
    }
    assertRateLimit(request, "benchmark-arbeid", {
      cost: benchmarkRequest.trials,
      globalLimit: 256,
      limit: 64,
      windowMs: 60_000,
    });

    const repository = await getLaboratoryRepository();
    await ensureInlineWorker();
    const job = await repository.enqueueBenchmark(benchmarkRequest);
    return Response.json(
      {
        estimatedProviderCalls: estimateBenchmarkProviderCalls(
          benchmarkRequest.trials,
          arena.rounds,
        ),
        job,
      },
      { headers: { "Cache-Control": "no-store" }, status: 202 },
    );
  });
}
