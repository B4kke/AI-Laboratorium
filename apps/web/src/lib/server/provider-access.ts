import type { ProviderId } from "@ai-lab/providers";

import { ApiUnavailableError } from "./http";

type RemoteProviderId = Exclude<ProviderId, "mock">;

function configuredProviderKey(providerId: RemoteProviderId): string | undefined {
  const value =
    providerId === "nvidia-nim" ? process.env.NVIDIA_API_KEY : process.env.OPENCODE_ZEN_API_KEY;
  const trimmed = value?.trim();
  return trimmed === undefined || trimmed.length === 0 ? undefined : trimmed;
}

export function isProviderConfigured(providerId: RemoteProviderId): boolean {
  return configuredProviderKey(providerId) !== undefined;
}

export function isRemoteProviderConfigured(): boolean {
  return isProviderConfigured("nvidia-nim") || isProviderConfigured("opencode-zen");
}

export function assertProviderConfigured(providerId: RemoteProviderId): void {
  if (!isProviderConfigured(providerId)) {
    throw new ApiUnavailableError(`Modellkilden ${providerId} er ikke konfigurert på serveren`);
  }
}
