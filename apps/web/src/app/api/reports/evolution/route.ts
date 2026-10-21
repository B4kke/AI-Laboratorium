import { StoredEvolutionResultSchema } from "@ai-lab/evolution";
import {
  createEvolutionReportHtml,
  createEvolutionReportJson,
  createEvolutionReportPdf,
} from "@ai-lab/reports";
import { z } from "zod";

import {
  assertRateLimit,
  handleApiRequest,
  readJsonBody,
  withConcurrencyLimit,
} from "@/lib/server/http";
import { verifyReportToken } from "@/lib/server/report-token";

export const runtime = "nodejs";

const FormatSchema = z.enum(["html", "json", "pdf"]);
const InputSchema = z
  .object({
    reportToken: z.string().min(1).max(128),
    result: StoredEvolutionResultSchema,
  })
  .strict();

export async function POST(request: Request) {
  return handleApiRequest(request, "/api/reports/evolution", async () => {
    assertRateLimit(request, "evolusjonsrapporter", {
      globalLimit: 48,
      limit: 12,
      windowMs: 60_000,
    });
    const format = FormatSchema.parse(new URL(request.url).searchParams.get("format") ?? "pdf");
    const { reportToken, result } = InputSchema.parse(await readJsonBody(request, 2_000_000));
    verifyReportToken(result, reportToken);
    const headers = {
      "Cache-Control": "no-store",
      "Content-Disposition": `attachment; filename="evolusjonsrapport-${result.run.id}.${format}"`,
    };
    return withConcurrencyLimit("rapportgenerering", format === "pdf" ? 2 : 4, async () => {
      if (format === "html") {
        return new Response(createEvolutionReportHtml(result), {
          headers: { ...headers, "Content-Type": "text/html; charset=utf-8" },
        });
      }
      if (format === "json") {
        return new Response(createEvolutionReportJson(result), {
          headers: { ...headers, "Content-Type": "application/json; charset=utf-8" },
        });
      }
      const pdf = Uint8Array.from(await createEvolutionReportPdf(result));
      return new Response(pdf.buffer, {
        headers: { ...headers, "Content-Type": "application/pdf" },
      });
    });
  });
}
