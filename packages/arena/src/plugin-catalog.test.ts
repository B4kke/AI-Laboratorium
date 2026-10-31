import { describe, expect, it, afterEach } from "vitest";

import {
  parseArenaPluginCatalog,
  registerArenaPluginCatalog,
  resolveArenaById,
  clearArenaPluginCatalog,
  getPluginArena,
  listArenaPlugins,
  arenaPluginCatalogMaxEntries,
  arenaPluginCatalogMaxBytes,
  arenaPluginEntryMaxBytes,
} from "./plugin-catalog";
import { builtInArenas } from "./builtins";

const baseArena = { ...builtInArenas[0] };
baseArena.id = "plugin-fangens-dilemma";

const validCatalog = {
  catalogVersion: "1.0",
  entries: [baseArena],
};

afterEach(() => {
  clearArenaPluginCatalog();
});

describe("plugin arena catalog", () => {
  it("registrerer og oppløser en plugin-arena", () => {
    registerArenaPluginCatalog(validCatalog);
    expect(resolveArenaById("plugin-fangens-dilemma")).toEqual(baseArena);
    expect(getPluginArena("plugin-fangens-dilemma")).toEqual(baseArena);
    expect(listArenaPlugins()).toHaveLength(1);
  });

  it("innebyggede arenaer vinner ved ID-kollisjon", () => {
    const colliding = { ...baseArena, id: "fangens-dilemma" };
    expect(() =>
      registerArenaPluginCatalog({ catalogVersion: "1.0", entries: [colliding] }),
    ).toThrow(/kolliderer med en innebygd arena/);
    // Innebygde skal fortsatt oppløses
    expect(resolveArenaById("fangens-dilemma")).toEqual(builtInArenas[0]);
  });

  it("avviser duplikat-id i samme katalog", () => {
    const dup = { ...baseArena };
    expect(() =>
      registerArenaPluginCatalog({ catalogVersion: "1.0", entries: [baseArena, dup] }),
    ).toThrow(/registrert mer enn én gang/);
  });

  it("avviser duplikat-id på tvers av registreringer", () => {
    registerArenaPluginCatalog(validCatalog);
    expect(() => registerArenaPluginCatalog(validCatalog)).toThrow(/registrert mer enn én gang/);
  });

  it("returnerer undefined for ukjent id", () => {
    expect(resolveArenaById("ikke-en-arena")).toBeUndefined();
    expect(getPluginArena("ikke-en-arena")).toBeUndefined();
  });

  it("clearArenaPluginCatalog tømmer registret", () => {
    registerArenaPluginCatalog(validCatalog);
    clearArenaPluginCatalog();
    expect(resolveArenaById("plugin-fangens-dilemma")).toBeUndefined();
    expect(listArenaPlugins()).toHaveLength(0);
  });

  it("parseArenaPluginCatalog avviser for mange entries", () => {
    const tooMany = Array.from({ length: arenaPluginCatalogMaxEntries + 1 }, (_, i) => ({
      ...baseArena,
      id: `plugin-${i}`,
    }));
    expect(() =>
      parseArenaPluginCatalog(JSON.stringify({ catalogVersion: "1.0", entries: tooMany })),
    ).toThrow(/for mange entries|32 items/);
  });

  it("parseArenaPluginCatalog avviser ugyldig JSON", () => {
    expect(() => parseArenaPluginCatalog("ikke json")).toThrow(/ikke gyldig JSON/);
  });

  it("parseArenaPluginCatalog avviser tom catalogVersion", () => {
    expect(() =>
      parseArenaPluginCatalog(JSON.stringify({ catalogVersion: "", entries: [] })),
    ).toThrow();
  });

  it("resolveArenaById oppløser innebygd arena selv om ingen plugin er registrert", () => {
    expect(resolveArenaById("fangens-dilemma")).toEqual(builtInArenas[0]);
  });

  it("eksponerer maksgrenser", () => {
    expect(arenaPluginCatalogMaxEntries).toBe(32);
    expect(arenaPluginCatalogMaxBytes).toBe(256_000);
    expect(arenaPluginEntryMaxBytes).toBe(14_000);
  });
});
