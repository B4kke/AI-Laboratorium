import { arenaValidationVersion } from "@ai-lab/arena";
import {
  ArenaSpecSchema,
  ArenaTemplateSchema,
  ArenaTemplateSourceSchema,
  createDeterministicId,
} from "@ai-lab/domain";
import { z } from "zod";

import {
  assertRateLimit,
  handleApiRequest,
  readJsonBody,
} from "@/lib/server/http";
import {
  getLaboratoryRepository,
  isDatabaseConfigured,
} from "@/lib/server/database";
import { assertLaboratoryAccess } from "@/lib/server/provider-access";

export const dynamic = "force-dynamic";

const CreateTemplateSchema = z
  .object({
    designerModelId: z.string().trim().min(1).max(200).optional(),
    designerProviderId: z.enum(["nvidia-nim", "opencode-zen"]).optional(),
    originatingPrompt: z.string().trim().min(12).max(2_000),
    source: ArenaTemplateSourceSchema,
    spec: ArenaSpecSchema,
  })
  .strict()
  .superRefine((value, context) => {
    if ((value.designerModelId === undefined) !== (value.designerProviderId === undefined)) {
      context.addIssue({
        code: "custom",
        message: "Velg både designer-modell og provider",
        path: ["designerModelId"],
      });
    }
  });

export function GET(request: Request) {
  return handleApiRequest(request, "/api/arena/templates", async () => {
    assertRateLimit(request, "arena-maler", {
      globalLimit: 240,
      limit: 60,
      windowMs: 60_000,
    });
    assertLaboratoryAccess(request);
    if (!isDatabaseConfigured()) {
      return Response.json(
        { persistence: "not-configured", templates: [] },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    const requestedLimit = Number(new URL(request.url).searchParams.get("limit") ?? 100);
    const limit = Number.isFinite(requestedLimit) ? requestedLimit : 100;
    const repository = await getLaboratoryRepository();
    const templates = await repository.listArenaTemplates(limit);
    return Response.json(
      { persistence: "postgres", templates },
      { headers: { "Cache-Control": "no-store" } },
    );
  });
}

export function POST(request: Request) {
  return handleApiRequest(request, "/api/arena/templates", async () => {
    assertRateLimit(request, "arena-maler", {
      globalLimit: 60,
      limit: 20,
      windowMs: 60_000,
    });
    assertLaboratoryAccess(request);
    const input = CreateTemplateSchema.parse(await readJsonBody(request, 128_000));
    const repository = await getLaboratoryRepository();
    const template = ArenaTemplateSchema.parse({
      createdAt: new Date().toISOString(),
      ...(input.designerModelId === undefined ? {} : { designerModelId: input.designerModelId }),
      ...(input.designerProviderId === undefined
        ? {}
        : { designerProviderId: input.designerProviderId }),
      id: createDeterministicId("arena", `template-${input.spec.id}-${input.spec.version}`),
      originatingPrompt: input.originatingPrompt,
      source: input.source,
      spec: input.spec,
      validationVersion: arenaValidationVersion,
    });
    const saved = await repository.saveArenaTemplate(template);
    return Response.json(
      { persistence: "postgres", template: saved },
      { headers: { "Cache-Control": "no-store" }, status: 201 },
    );
  });
}
