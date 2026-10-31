import {
  builtInArenas,
  clearArenaPluginCatalog,
  registerArenaPluginCatalog,
} from "@ai-lab/arena";
import { afterEach, describe, expect, it } from "vitest";

import { getArenaCatalogSnapshot } from "./arena-catalog";

afterEach(() => clearArenaPluginCatalog());

describe("serverens arena-katalog", () => {
  it("inneholder alle innebygde arenaer", () => {
    const snapshot = getArenaCatalogSnapshot();
    expect(snapshot.map(({ id }) => id)).toEqual(builtInArenas.map(({ id }) => id));
  });

  it("tar med plugin-arenaer som er registrert ved oppstart", () => {
    const plugin = { ...builtInArenas[0]!, id: "plugin-katalog-test" };
    registerArenaPluginCatalog({ catalogVersion: "test-1", entries: [plugin] });

    const snapshot = getArenaCatalogSnapshot();
    expect(snapshot).toHaveLength(builtInArenas.length + 1);
    expect(snapshot.find(({ id }) => id === "plugin-katalog-test")).toEqual(plugin);
  });

  it("lar innebygde arenaer vinne over en plugin med samme id", () => {
    expect(() =>
      registerArenaPluginCatalog({
        catalogVersion: "test-2",
        entries: [{ ...builtInArenas[0]!, id: builtInArenas[0]!.id }],
      }),
    ).toThrow(/kolliderer med en innebygd arena/);

    const snapshot = getArenaCatalogSnapshot();
    expect(snapshot).toHaveLength(builtInArenas.length);
  });
});
