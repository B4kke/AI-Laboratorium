import { AgentStrategySchema, type AgentStrategy } from "@ai-lab/domain";
import { z } from "zod";

/**
 * Versjonen av den deklarative scripted-baseline-katalogen.
 * Økes når en eksisterende baseline endrer policy.
 */
export const scriptedBaselineCatalogVersion = "1.0";

export const ScriptedBaselineSpecSchema = z
  .object({
    description: z.string().trim().min(1).max(240),
    displayName: z.string().trim().min(1).max(80),
    id: z.string().trim().regex(/^scripted-[a-z0-9-]{2,40}$/),
    policy: AgentStrategySchema,
  })
  .strict();

export type ScriptedBaselineSpec = z.infer<typeof ScriptedBaselineSpecSchema>;

/**
 * Faste, deterministiske motstandere. `id` er modell-ID-en agenten lagres med,
 * og `policy` er den autoritative strategien for den ID-en. Det gjør en baseline
 * reproduserbar på tvers av lagrede snapshots, dueller og rapporter.
 */
const declaredBaselines: readonly ScriptedBaselineSpec[] = [
  {
    description: "Tilpasser seg motstanderens forrige handling.",
    displayName: "Adaptiv baseline",
    id: "scripted-adaptive",
    policy: "adaptive",
  },
  {
    description: "Velger den første lovlige handlingen hver runde.",
    displayName: "Samarbeidende baseline",
    id: "scripted-cooperative",
    policy: "cooperative",
  },
  {
    description: "Velger den andre lovlige handlingen hver runde.",
    displayName: "Opportunistisk baseline",
    id: "scripted-opportunist",
    policy: "opportunist",
  },
  {
    description: "Varierer mellom handlingene med en fast, forsiktig rytme.",
    displayName: "Forsiktig baseline",
    id: "scripted-risk-averse",
    policy: "risk_averse",
  },
  {
    description: "Velger seedet tilfeldig handling som kan reproduseres.",
    displayName: "Uforutsigbar baseline",
    id: "scripted-unpredictable",
    policy: "unpredictable",
  },
];

export const scriptedBaselines: readonly ScriptedBaselineSpec[] = Object.freeze(
  declaredBaselines.map((spec) =>
    Object.freeze(ScriptedBaselineSpecSchema.parse(spec)),
  ),
);

const baselinesById = new Map<string, ScriptedBaselineSpec>();
for (const baseline of scriptedBaselines) {
  if (baselinesById.has(baseline.id)) {
    throw new Error(`Scripted-baselinen «${baseline.id}» er definert mer enn én gang`);
  }
  baselinesById.set(baseline.id, baseline);
}

export function listScriptedBaselines(): readonly ScriptedBaselineSpec[] {
  return scriptedBaselines;
}

export function resolveScriptedBaseline(modelId: string): ScriptedBaselineSpec | undefined {
  return baselinesById.get(modelId);
}

/**
 * Modell-ID-en er autoritativ for kjente baselines. Ukjente modell-ID-er
 * faller tilbake til agentens eksplisitte strategi, slik at egendefinerte
 * mock-modeller fortsatt kan styres per agent.
 */
export function resolveScriptedPolicy(
  modelId: string,
  fallback: AgentStrategy,
): { baseline?: ScriptedBaselineSpec; policy: AgentStrategy } {
  const baseline = resolveScriptedBaseline(modelId);
  return baseline === undefined
    ? { policy: fallback }
    : { baseline, policy: baseline.policy };
}
