import { EntityIdSchema } from "@ai-lab/domain";
import {
  parseStoredEvolutionResult,
  type EvolutionRequest,
  type StoredEvolutionResult,
} from "@ai-lab/evolution";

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
  return handleApiRequest(request, "/api/evolution/[jobId]", async () => {
    assertRateLimit(request, "evolusjon-status", {
      globalLimit: 1_200,
      limit: 300,
      windowMs: 60_000,
    });
    assertLaboratoryAccess(request);
    const { jobId: rawJobId } = await context.params;
    const jobId = EntityIdSchema.parse(rawJobId);
    const repository = await getLaboratoryRepository();
    const job = await repository.getEvolutionJob<EvolutionRequest, StoredEvolutionResult>(jobId);
    if (job === null) throw new ApiNotFoundError(`Evolution-jobben ${jobId} finnes ikke`);
    const result = job.result === null ? null : parseStoredEvolutionResult(job.result);
    return Response.json(
      {
        feed: await repository.listEvolutionFeed(jobId),
        job: { ...job, result },
        // Beviset er kortlevd og utstedes på nytt hver gang resultatet leses.
        ...(result === null ? {} : { reportToken: createReportToken(result) }),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  });
}
