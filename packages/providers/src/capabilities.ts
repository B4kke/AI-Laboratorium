import type { ProviderSnapshot } from "@ai-lab/domain";

export type InferredCapabilities = {
  endpointFamily: ProviderSnapshot["endpointFamily"];
  supportsStructuredOutput: boolean;
  supportsTools: boolean;
  supportsVision: boolean;
};

export type CapabilityProviderId = ProviderSnapshot["providerId"];

/**
 * Fjern `opencode/`-prefiks for direkte OpenCode-kall. API-et forventer bar ID.
 * `private/` er NVIDIA NIMs interne dekoreringsprefiks på svarets `model`-felt
 * og fjernes generisk så identitetssammenligning ikke skal feile på dekorasjon.
 */
export function stripProviderPrefix(modelId: string): string {
  const trimmed = modelId.trim();
  const slash = trimmed.indexOf("/");
  if (slash > 0) {
    const prefix = trimmed.slice(0, slash).toLowerCase();
    if (prefix === "opencode") return trimmed.slice(slash + 1);
  }
  return trimmed.replace(/^private\//i, "");
}

export function normalizeModelIdForComparison(modelId: string): string {
  return stripProviderPrefix(modelId).toLowerCase();
}

/**
 * OpenCode Console dokumenterer at GPT-, Grok- og Muse-modeller bruker
 * Responses-API-et. Chat-completions mot disse kan gi HTTP 500.
 * NVIDIA NIM-adapteren bruker chat-completions for hele sin katalog.
 */
export function isResponsesModel(
  modelId: string,
  providerId: CapabilityProviderId = "opencode-zen",
): boolean {
  if (providerId !== "opencode-zen") return false;
  const bare = stripProviderPrefix(modelId).toLowerCase();
  return (
    bare.startsWith("muse-") ||
    bare.startsWith("gpt-") ||
    bare.startsWith("grok-") ||
    bare.startsWith("codex-")
  );
}

/** Bakoverkompatibelt navn for OpenCode Responses-modeller. */
export function isResponsesOnlyModel(modelId: string): boolean {
  return isResponsesModel(modelId, "opencode-zen");
}

/**
 * Modeller som ikke kan brukes som arena-agenter: sikkerhetsklassifisering,
 * embedding, parsing og reward-modeller.
 */
export function isNonChatModel(modelId: string): boolean {
  const bare = stripProviderPrefix(modelId).toLowerCase();
  return (
    bare.includes("safety-guard") ||
    bare.includes("content-safety") ||
    bare.includes("embed") ||
    bare.includes("nemotron-parse") ||
    bare.includes("reward") ||
    bare.includes("rerank")
  );
}

export function inferModelCapabilities(
  modelId: string,
  providerId: CapabilityProviderId = "opencode-zen",
): InferredCapabilities {
  const supportsVision =
    providerId === "nvidia-nim" && /nemotron-3\.5-super-vl-120b-a12b/i.test(modelId);
  if (isResponsesModel(modelId, providerId)) {
    return {
      endpointFamily: "responses",
      supportsStructuredOutput: true,
      supportsTools: true,
      supportsVision,
    };
  }
  if (isNonChatModel(modelId)) {
    return {
      endpointFamily: "chat-completions",
      supportsStructuredOutput: false,
      supportsTools: false,
      supportsVision,
    };
  }
  return {
    endpointFamily: "chat-completions",
    supportsStructuredOutput: true,
    supportsTools: true,
    supportsVision,
  };
}
