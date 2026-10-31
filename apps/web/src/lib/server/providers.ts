import { readFileSync } from "node:fs";
import { ensureArenaPluginCatalogFromEnvironment } from "@ai-lab/arena";
import {
  createEnvironmentProviders,
  ProviderRegistry,
  type ModelDescriptor,
  type ProviderHealth,
  type ProviderId,
} from "@ai-lab/providers";

export type ProviderCatalogEntry = {
  health: ProviderHealth;
  id: ProviderId;
  models: readonly ModelDescriptor[];
  name: string;
};

const providers = createEnvironmentProviders(process.env);
ensureArenaPluginCatalogFromEnvironment({
  environment: process.env,
  readTextFile: (path: string) => readFileSync(path, "utf8"),
});

const registry = new ProviderRegistry(providers);
const freeOnly = process.env.PROVIDER_FREE_ONLY !== "false";

export function getProviderRegistry(): ProviderRegistry {
  return registry;
}

const providerNames: Record<ProviderId, string> = {
  mock: "Lokale baselines",
  "nvidia-nim": "NVIDIA NIM",
  "opencode-zen": "OpenCode Zen",
};

export async function getProviderCatalog(): Promise<readonly ProviderCatalogEntry[]> {
  return Promise.all(
    providers.map(async (provider) => {
      const health = await provider.health();
      let models: readonly ModelDescriptor[] = [];
      if (health.status === "available" || provider.id === "mock") {
        try {
          models = (await provider.listModels()).filter(
            ({ freeClassification }) =>
              !freeOnly || freeClassification === "confirmed-free",
          );
        } catch {
          models = [];
        }
      }
      return { health, id: provider.id, models, name: providerNames[provider.id] };
    }),
  );
}
