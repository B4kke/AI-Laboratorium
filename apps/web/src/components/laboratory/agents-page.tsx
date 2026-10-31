"use client";

import { ShieldCheck, Sparkles } from "lucide-react";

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
      <div className="rounded-2xl border border-white/8 bg-white/[0.02] p-5 sm:p-7">
        <div className="flex items-start gap-3">
          <div className="grid size-9 shrink-0 place-items-center rounded-xl border border-cyan-300/15 bg-cyan-300/[0.07] text-cyan-200">
            <Sparkles className="size-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-medium text-white">Agentbiblioteket er klart for lagring</h3>
            <p className="mt-1 max-w-2xl text-xs leading-5 text-white/50">
              Lagre agentutkast fra Duell eller Evolusjon når PostgreSQL er konfigurert.
              Hvert snapshot beholder strategi, SOUL.md, modellvalg og lineage; private
              nøkler lagres aldri i agenten.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
