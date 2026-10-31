"use client";

import { BarChart3, FileCheck2, ShieldCheck } from "lucide-react";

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
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-white/8 bg-white/[0.02] p-5">
          <FileCheck2 className="size-5 text-cyan-200" />
          <h3 className="mt-3 text-sm font-medium">Duellrapporter</h3>
          <p className="mt-1 text-xs leading-5 text-white/50">
            Etter hver duell finner du eksport til HTML, JSON og PDF ved resultatet.
            Rapporten inneholder arena, seed, modellversjoner, score og replay-data.
          </p>
        </div>
        <div className="rounded-2xl border border-white/8 bg-white/[0.02] p-5">
          <ShieldCheck className="size-5 text-emerald-200" />
          <h3 className="mt-3 text-sm font-medium">Etterprøvbar signering</h3>
          <p className="mt-1 text-xs leading-5 text-white/50">
            Rapportbevis signeres på serveren. I produksjon må REPORT_SIGNING_SECRET
            være satt; hemmeligheten inngår aldri i rapporten.
          </p>
        </div>
      </div>
    </div>
  );
}
