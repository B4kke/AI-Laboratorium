import { z } from "zod";
import { getBuiltInArena } from "./builtins";
import { assertValidArenaSpec } from "./validation";
import type { ArenaSpec } from "@ai-lab/domain";

/** Maks antall plugin-arenaer per katalog. */
export const arenaPluginCatalogMaxEntries = 32;

/** Maks total størrelse på katalog-filen i byte. */
export const arenaPluginCatalogMaxBytes = 256_000;

/** Maks størrelse per arena-entry i byte. */
export const arenaPluginEntryMaxBytes = 14_000;

export type ArenaPluginCatalog = {
  catalogVersion: string;
  entries: readonly ArenaSpec[];
};

const ArenaPluginCatalogShapeSchema = z
  .object({
    catalogVersion: z.string().trim().min(1).max(30),
    entries: z.array(z.record(z.string(), z.unknown())).max(arenaPluginCatalogMaxEntries),
  })
  .strict();

function byteLengthUtf8(value: string): number {
  return new TextEncoder().encode(value).length;
}

export function parseArenaPluginCatalog(rawJson: string): ArenaPluginCatalog {
  const rawBytes = byteLengthUtf8(rawJson);
  if (rawBytes > arenaPluginCatalogMaxBytes) {
    throw new Error(
      `Plugin-arena-katalogen er for stor (${rawBytes} byte, maks ${arenaPluginCatalogMaxBytes})`,
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (error) {
    throw new Error("Plugin-arena-katalogen er ikke gyldig JSON", { cause: error });
  }

  const shape = ArenaPluginCatalogShapeSchema.safeParse(parsed);
  if (!shape.success) {
    throw new Error(
      `Plugin-arena-katalogen er ugyldig: ${shape.error.issues.map((i) => i.message).join("; ")}`,
    );
  }

  const entries: ArenaSpec[] = [];
  for (const entry of shape.data.entries) {
    const serialized = JSON.stringify(entry);
    const entryBytes = byteLengthUtf8(serialized);
    if (entryBytes > arenaPluginEntryMaxBytes) {
      const entryId = (entry as { id?: unknown }).id ?? "<ukjent>";
      throw new Error(
        `Plugin-arena «${entryId}» er for stor (${entryBytes} byte, maks ${arenaPluginEntryMaxBytes})`,
      );
    }
    entries.push(assertValidArenaSpec(entry));
  }

  return { catalogVersion: shape.data.catalogVersion, entries };
}

const registeredPluginArenas = new Map<string, ArenaSpec>();
let registeredCatalogVersion: string | undefined;

/**
 * Registrer en plugin-arena-katalog. Feiler ved kollisjon med innebygd eller
 * allerede registrert plugin-id. Hele katalogen registreres atomisk: enten
 * alle entries blir registrert, eller ingen.
 */
export function registerArenaPluginCatalog(catalog: ArenaPluginCatalog): void {
  const seenInThisCatalog = new Set<string>();
  for (const entry of catalog.entries) {
    if (getBuiltInArena(entry.id) !== undefined) {
      throw new Error(`Plugin-arenaen «${entry.id}» kolliderer med en innebygd arena`);
    }
    if (seenInThisCatalog.has(entry.id) || registeredPluginArenas.has(entry.id)) {
      throw new Error(`Plugin-arenaen «${entry.id}» er registrert mer enn én gang`);
    }
    seenInThisCatalog.add(entry.id);
  }
  for (const entry of catalog.entries) {
    registeredPluginArenas.set(entry.id, entry);
  }
  registeredCatalogVersion = catalog.catalogVersion;
}

export function getPluginArena(id: string): ArenaSpec | undefined {
  return registeredPluginArenas.get(id);
}

export function listArenaPlugins(): readonly ArenaSpec[] {
  return [...registeredPluginArenas.values()];
}

export function getArenaCatalogProvenance(
  id: string,
): { catalogVersion: string } | undefined {
  if (!registeredPluginArenas.has(id)) return undefined;
  return registeredCatalogVersion === undefined
    ? undefined
    : { catalogVersion: registeredCatalogVersion };
}

export function clearArenaPluginCatalog(): void {
  registeredPluginArenas.clear();
  registeredCatalogVersion = undefined;
}

/**
 * Oppløser en arena-ID: først innebygde arenaer, deretter plugin-arenaer.
 * Built-in vinner ved ID-kollisjon.
 */
export function resolveArenaById(id: string): ArenaSpec | undefined {
  return getBuiltInArena(id) ?? registeredPluginArenas.get(id);
}

/**
 * Last ARENA_PLUGIN_CATALOG fra miljøet og registrer den.
 * Env unset = ingen endring. Kalles én gang per prosess ved oppstart.
 */
export function ensureArenaPluginCatalogFromEnvironment(input: {
  environment: Readonly<Record<string, string | undefined>>;
  readTextFile: (path: string) => string;
}): void {
  const rawPath = input.environment.ARENA_PLUGIN_CATALOG?.trim();
  const path = rawPath === undefined || rawPath.length === 0 ? undefined : rawPath;
  if (path === undefined) return;
  registerArenaPluginCatalog(parseArenaPluginCatalog(input.readTextFile(path)));
}
