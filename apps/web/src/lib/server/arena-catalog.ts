import { builtInArenas, listArenaPlugins } from "@ai-lab/arena";
import type { ArenaSpec } from "@ai-lab/domain";

/**
 * Serverens kanoniske arena-katalog: innebygde arenaer pluss plugin-arenaer
 * som ble registrert fra `ARENA_PLUGIN_CATALOG` ved oppstart.
 *
 * Klienten skal aldri slå opp i katalogen selv. Den får listen ferdig løst
 * som props, slik at plugin-arenaer er synlige i UI uten at klientbundelen
 * må kjenne registret.
 */
export function getArenaCatalogSnapshot(): readonly ArenaSpec[] {
  const byId = new Map<string, ArenaSpec>(
    builtInArenas.map((arena) => [arena.id, arena]),
  );
  for (const arena of listArenaPlugins()) {
    if (!byId.has(arena.id)) byId.set(arena.id, arena);
  }
  return [...byId.values()];
}
