"use client";

import type { BenchmarkRun } from "@ai-lab/domain";
import { BotMessageSquare, Scale, ShieldCheck } from "lucide-react";

import {
  baselineVerdictExplanation,
  baselineVerdictView,
  type BaselineVerdictTone,
} from "@/lib/baseline-verdict";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type BaselineVerdictProps = {
  run: BenchmarkRun;
};

const toneClasses: Record<BaselineVerdictTone, string> = {
  "beats-baseline": "border-emerald-300/25 bg-emerald-400/[0.08] text-emerald-100",
  inconclusive: "border-amber-300/25 bg-amber-400/[0.08] text-amber-100",
  "loses-to-baseline": "border-red-300/25 bg-red-400/[0.08] text-red-100",
};

const toneIcons: Record<BaselineVerdictTone, typeof Scale> = {
  "beats-baseline": ShieldCheck,
  inconclusive: Scale,
  "loses-to-baseline": Scale,
};

export function BaselineVerdict({ run }: BaselineVerdictProps) {
  const view = baselineVerdictView(run);
  if (view === null) return null;

  const Icon = toneIcons[view.tone];

  return (
    <div
      aria-label="Baseline-sammenligning"
      className={cn("mt-3 rounded-xl border p-3", toneClasses[view.tone])}
      role="group"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Icon className="size-4 shrink-0" />
        <p className="text-xs font-semibold">{view.headline}</p>
        <Badge className="w-fit" variant="outline">
          {view.sampleLabel}
        </Badge>
      </div>
      <p className="mt-2 text-[11px] leading-5">
        <strong className="font-medium">{view.challengerName}</strong> vant{" "}
        <span className="font-mono">{view.challengerWinRate}</span> av duellene (95 %), mot{" "}
        <span className="font-mono">{view.baselineWinRate}</span> for{" "}
        <strong className="font-medium">{view.baselineName}</strong>.
      </p>
      <p className="mt-1 text-[11px] leading-5 opacity-90">
        {baselineVerdictExplanation(view)}
      </p>
      <p className="mt-1 flex items-start gap-1.5 text-[10px] leading-4 opacity-75">
        <BotMessageSquare className="mt-0.5 size-3 shrink-0" />
        Nullhypotesen er 50 % seiersrate mellom like sterke motstandere. En scriptet baseline er en
        deterministisk kontroll, ikke en AI-agent.
      </p>
    </div>
  );
}
