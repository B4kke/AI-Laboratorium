"use client";

import { BarChart3 } from "lucide-react";

export function ReportsPage() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <BarChart3 className="size-5 text-cyan-200" />
        <h2 className="text-lg font-semibold">Rapporter</h2>
      </div>
      <p className="text-sm text-white/50">
        Etterprøvbare PDF-, HTML- og JSON-rapporter for dueller, serier og evolusjon.
      </p>
      <div className="rounded-xl border border-white/7 bg-white/[0.02] p-6 text-center text-white/40 text-sm">
        Rapporter eksporteres fra duell- og evolusjonsvisningene.
      </div>
    </div>
  );
}
