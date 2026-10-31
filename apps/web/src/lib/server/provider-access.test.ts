import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiUnavailableError } from "./http";
import {
  assertProviderConfigured,
  isProviderConfigured,
  isRemoteProviderConfigured,
} from "./provider-access";

afterEach(() => vi.unstubAllEnvs());

describe("provider-konfigurasjon", () => {
  it("holder en ukonfigurert provider lukket", () => {
    vi.stubEnv("NVIDIA_API_KEY", "");
    expect(isProviderConfigured("nvidia-nim")).toBe(false);
    expect(() => assertProviderConfigured("nvidia-nim")).toThrow(ApiUnavailableError);
  });

  it("åpner en provider når serveren har nøkkelen", () => {
    vi.stubEnv("OPENCODE_ZEN_API_KEY", "provider-hemmelighet");
    expect(isProviderConfigured("opencode-zen")).toBe(true);
    expect(() => assertProviderConfigured("opencode-zen")).not.toThrow();
  });

  it("rapporterer når minst én ekstern provider er konfigurert", () => {
    vi.stubEnv("NVIDIA_API_KEY", "nvidia-hemmelighet");
    vi.stubEnv("OPENCODE_ZEN_API_KEY", "");
    expect(isRemoteProviderConfigured()).toBe(true);

    vi.stubEnv("NVIDIA_API_KEY", "");
    expect(isRemoteProviderConfigured()).toBe(false);
  });
});
