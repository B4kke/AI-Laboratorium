"use client";

import { ShieldCheck } from "lucide-react";

export function AgentsPage() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <ShieldCheck className="size-5 text-cyan-200" />
        <h2 className="text-lg font-semibold">Agentbibliotek</h2>
      </div>
      <p className="text-sm text-white/50">
        Lagrede agenter, SOUL.md, minne og versjonerte snapshots.
      </p>
      <div className="rounded-xl border border-white/7 bg-white/[0.02] p-6 text-center text-white/40 text-sm">
        Agent-sider oppbygges i neste iterasjon.
      </div>
    </div>
  );
}
