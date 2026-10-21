"use client";

import type { DuelBenchmarkEvaluation, BenchmarkMatch } from "@ai-lab/evaluation";
import {
  ArrowLeftRight,
  BarChart3,
  Dna,
  History,
  RotateCw,
  Save,
  Swords,
} from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { DuelHistoryEntry } from "@/lib/laboratory-types";

type DuelActionsProps = {
  agentAName: string;
  agentBName: string;
  benchmark: DuelBenchmarkEvaluation | null;
  benchmarkMatches: readonly BenchmarkMatch[];
  benchmarkProgress: { completed: number; total: number } | null;
  benchmarking: boolean;
  busy: boolean;
  canPersistTemplates: boolean;
  history: readonly DuelHistoryEntry[];
  onBenchmark: (trials: number) => void;
  onEvolve: () => void;
  onNewSeed: () => void;
  onSaveTemplate: () => void;
  onSwapSides: () => void;
  onToggleComparison: () => void;
  saveMessage: string | null;
  savingTemplate: boolean;
  showComparison: boolean;
};

function percent(value: number): string {
  return `${Math.round(value * 100)} %`;
}

function interval(values: { lower: number; upper: number }): string {
  return `${percent(values.lower)}–${percent(values.upper)}`;
}

function winnerName(entry: DuelHistoryEntry): string {
  if (entry.result.winner === "draw") return "Uavgjort";
  return entry.result.winner === entry.agentASide
    ? entry.agentAName
    : entry.agentBName;
}

function agentScores(entry: DuelHistoryEntry): { a: number; b: number } {
  return entry.agentASide === "a"
    ? entry.result.scores
    : { a: entry.result.scores.b, b: entry.result.scores.a };
}

export function DuelActions({
  agentAName,
  agentBName,
  benchmark,
  benchmarkMatches,
  benchmarkProgress,
  benchmarking,
  busy,
  canPersistTemplates,
  history,
  onBenchmark,
  onEvolve,
  onNewSeed,
  onSaveTemplate,
  onSwapSides,
  onToggleComparison,
  saveMessage,
  savingTemplate,
  showComparison,
}: DuelActionsProps) {
  const [trials, setTrials] = useState("4");
  const trialCount = Number(trials);
  return (
    <section
      aria-label="Etter duellen"
      className="glass-panel rounded-2xl border border-white/8 p-4"
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold">Etter duellen</p>
          <p className="text-[11px] leading-5 text-muted-foreground">
            Gjenta med ny startverdi, bytt sider eller løft duellen til en serie.
          </p>
        </div>
        <Badge className="w-fit" variant="outline">
          {history.length} fullført{history.length === 1 ? "" : "e"}
        </Badge>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <Button disabled={busy} onClick={onNewSeed} size="sm" variant="outline">
          <RotateCw /> Ny startverdi + kjør
        </Button>
        <Button disabled={busy} onClick={onSwapSides} size="sm" variant="outline">
          <ArrowLeftRight /> Bytt sider
        </Button>
        <Button
          disabled={!canPersistTemplates || busy || savingTemplate}
          onClick={onSaveTemplate}
          size="sm"
          title={
            canPersistTemplates
              ? "Lagre gjeldende arena som mal"
              : "Krever DATABASE_URL for varig lagring"
          }
          variant="outline"
        >
          <Save /> {savingTemplate ? "Lagrer…" : "Lagre som mal"}
        </Button>
        <Button disabled={busy} onClick={onEvolve} size="sm" variant="outline">
          <Dna /> Evolver dette oppsettet
        </Button>
        <Button
          aria-pressed={showComparison}
          disabled={history.length === 0}
          onClick={onToggleComparison}
          size="sm"
          variant="outline"
        >
          <History /> {showComparison ? "Skjul sammenligning" : "Sammenlign dueller"}
        </Button>
        <div className="flex gap-2">
          <Select value={trials} onValueChange={setTrials}>
            <SelectTrigger aria-label="Antall dueller i serien" className="w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {["2", "4", "6", "8"].map((value) => (
                <SelectItem key={value} value={value}>
                  Best av {value}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            className="flex-1"
            disabled={busy || benchmarking}
            onClick={() => onBenchmark(trialCount)}
            size="sm"
          >
            <Swords /> {benchmarking ? "Kjører serie…" : "Kjør serie"}
          </Button>
        </div>
      </div>

      {benchmarkProgress !== null ? (
        <p className="mt-3 text-[11px] leading-5 text-cyan-100">
          Serie: {benchmarkProgress.completed} av {benchmarkProgress.total} dueller fullført.
          Sidene byttes automatisk for hver kamp.
        </p>
      ) : null}
      {saveMessage !== null ? (
        <p className="mt-3 text-[11px] leading-5 text-emerald-200">{saveMessage}</p>
      ) : null}

      {benchmark !== null ? (
        <div className="mt-4 rounded-xl border border-white/7 bg-black/15 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-xs font-medium">
              <BarChart3 className="size-4 text-cyan-200" /> Serie-resultat
            </p>
            <p className="text-[10px] text-muted-foreground">
              {benchmark.sampleCount} dueller · sidebalanse {benchmark.sideBalance.a}/
              {benchmark.sideBalance.b} · {benchmark.draws} uavgjort
            </p>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-left text-[11px]">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="border-b border-white/7 p-2 font-medium">Agent</th>
                  <th className="border-b border-white/7 p-2 font-medium">Seire</th>
                  <th className="border-b border-white/7 p-2 font-medium">Tap</th>
                  <th className="border-b border-white/7 p-2 font-medium">Uavgjort</th>
                  <th className="border-b border-white/7 p-2 font-medium">Seiersrate (95 %)</th>
                  <th className="border-b border-white/7 p-2 font-medium">Snittmargin</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { evaluation: benchmark.agentA, name: agentAName },
                  { evaluation: benchmark.agentB, name: agentBName },
                ].map(({ evaluation, name }) => (
                  <tr key={evaluation.agent}>
                    <th className="border-b border-white/5 p-2 font-medium">{name}</th>
                    <td className="border-b border-white/5 p-2 font-mono text-emerald-200">
                      {evaluation.wins}
                    </td>
                    <td className="border-b border-white/5 p-2 font-mono text-red-200">
                      {evaluation.losses}
                    </td>
                    <td className="border-b border-white/5 p-2 font-mono">
                      {evaluation.draws}
                    </td>
                    <td className="border-b border-white/5 p-2 font-mono">
                      {percent(evaluation.winRate)} ({interval(evaluation.winRateInterval)})
                    </td>
                    <td className="border-b border-white/5 p-2 font-mono">
                      {evaluation.averageMargin > 0 ? "+" : ""}
                      {evaluation.averageMargin.toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 grid gap-1.5 text-[10px] text-muted-foreground sm:grid-cols-2 lg:grid-cols-4">
            {benchmarkMatches.map((match, index) => (
              <div
                className="rounded-lg border border-white/6 bg-white/[0.02] px-2 py-1.5"
                key={match.result.matchId}
              >
                <span className="font-mono text-foreground/90">#{index + 1}</span>{" "}
                {match.result.winner === "draw"
                  ? "uavgjort"
                  : match.result.winner === match.agentASide
                    ? agentAName
                    : agentBName}{" "}
                <span className="font-mono">
                  {match.agentASide === "a"
                    ? `${match.result.scores.a}–${match.result.scores.b}`
                    : `${match.result.scores.b}–${match.result.scores.a}`}
                </span>{" "}
                · <span title={match.result.seed}>{match.result.seed.slice(0, 16)}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {showComparison ? (
        <div className="mt-4 rounded-xl border border-white/7 bg-black/15 p-3">
          <p className="text-xs font-medium">Sammenligning av fullførte dueller</p>
          {history.length === 0 ? (
            <p className="mt-2 text-[11px] text-muted-foreground">Ingen dueller ennå.</p>
          ) : (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left text-[11px]">
                <thead className="text-muted-foreground">
                  <tr>
                    <th className="border-b border-white/7 p-2 font-medium">#</th>
                    <th className="border-b border-white/7 p-2 font-medium">Startverdi</th>
                    <th className="border-b border-white/7 p-2 font-medium">Resultat</th>
                    <th className="border-b border-white/7 p-2 font-medium">Poeng</th>
                    <th className="border-b border-white/7 p-2 font-medium">Vinner</th>
                    <th className="border-b border-white/7 p-2 font-medium">Fingeravtrykk</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((entry, index) => {
                    const scores = agentScores(entry);
                    return (
                      <tr key={entry.result.matchId}>
                        <td className="border-b border-white/5 p-2 font-mono">{index + 1}</td>
                        <td
                          className="max-w-[140px] truncate border-b border-white/5 p-2 font-mono"
                          title={entry.result.seed}
                        >
                          {entry.result.seed}
                        </td>
                        <td className="border-b border-white/5 p-2">
                          {entry.agentAName} {entry.agentASide.toUpperCase()} ·{" "}
                          {entry.agentBName}{" "}
                          {entry.agentASide === "a" ? "B" : "A"}
                        </td>
                        <td className="border-b border-white/5 p-2 font-mono">
                          {scores.a}–{scores.b}
                        </td>
                        <td className="border-b border-white/5 p-2">{winnerName(entry)}</td>
                        <td className="border-b border-white/5 p-2 font-mono text-[10px]">
                          {entry.result.replayFingerprint}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
