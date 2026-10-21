import { BenchmarkRunSchema, EntityIdSchema } from "@ai-lab/domain";

import { getLaboratoryRepository } from "@/lib/server/database";
import {
  ApiNotFoundError,
  assertRateLimit,
  handleApiRequest,
} from "@/lib/server/http";
import { assertLaboratoryAccess } from "@/lib/server/provider-access";
import { createReportToken } from "@/lib/server/report-token";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ jobId: string }> },
) {
  return handleApiRequest(request, "/api/benchmarks/[jobId]", async () => {
    assertRateLimit(request, "benchmark-status", {
      globalLimit: 1_200,
      limit: 300,
      windowMs: 60_000,
    });
    assertLaboratoryAccess(request);
    const { jobId: rawJobId } = await context.params;
    const jobId = EntityIdSchema.parse(rawJobId);
    const repository = await getLaboratoryRepository();
    const job = await repository.getEvolutionJob(jobId);
    if (job === null || job.kind !== "benchmark") {
      throw new ApiNotFoundError(`Benchmark-jobben ${jobId} finnes ikke`);
    }
    const run = job.result === null ? null : BenchmarkRunSchema.parse(job.result);
    return Response.json(
      {
        job,
        run,
        // Beviset er kortlevd og utstedes på nytt hver gang resultatet leses.
        ...(run === null ? {} : { reportToken: createReportToken(run) }),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  });
}

