import { Shell } from "@/components/layout/shell";
import { getArenaCatalogSnapshot } from "@/lib/server/arena-catalog";

export const dynamic = "force-dynamic";

export default function Forside() {
  return <Shell initialArenas={getArenaCatalogSnapshot()} />;
}
