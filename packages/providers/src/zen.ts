import { isNonChatModel, normalizeModelIdForComparison } from "./capabilities";
import { OpenAICompatibleProvider } from "./openai-compatible";

export type OpenCodeZenProviderOptions = {
  apiKey?: string;
  fetcher?: typeof fetch;
  freeOnly?: boolean;
  requestTimeoutMs?: number;
};

/**
 * OpenCode Console (tidligere Zen) via https://opencode.ai/inference/v1.
 *
 * - Chat-modeller (f.eks. deepseek-v4.1-flash-free og
 *   nemotron-3.5-lightning-free) bruker /chat/completions via AI SDK.
 * - GPT-, Grok- og Muse-modeller bruker /responses og kjøres gjennom den
 *   offisielle `@ai-sdk/openai`-provideren.
 * - Modell-ID-er kan oppgis med eller uten `opencode/`-prefiks; API-kall
 *   normaliseres til bar ID mens snapshot bevarer katalog-ID-en.
 * - `big-pickle` er gratis uten `-free`-suffiks. Alle andre gratis-ID-er
 *   klassifiseres bare når de eksplisitt slutter på `-free`.
 */

function isConfirmedFreeOpenCodeModel(modelId: string): boolean {
  const bare = normalizeModelIdForComparison(modelId);
  return bare.endsWith("-free") || bare === "big-pickle";
}

export function createOpenCodeZenProvider(options: OpenCodeZenProviderOptions = {}) {
  return new OpenAICompatibleProvider({
    baseUrl: "https://opencode.ai/inference/v1",
    id: "opencode-zen",
    modelClassifier: (id) => (isConfirmedFreeOpenCodeModel(id) ? "confirmed-free" : "unknown"),
    // Jev/System One har et eget endepunkt og kan ikke kalles som en
    // OpenAI-kompatibel chat-modell. Skjul også embed/safety/parse-modeller.
    modelFilter: (id) => !id.toLowerCase().startsWith("jev-") && !isNonChatModel(id),
    policy: { freeOnly: options.freeOnly ?? true },
    ...(options.apiKey === undefined ? {} : { apiKey: options.apiKey }),
    ...(options.fetcher === undefined ? {} : { fetcher: options.fetcher }),
    ...(options.requestTimeoutMs === undefined
      ? {}
      : { requestTimeoutMs: options.requestTimeoutMs }),
  });
}
