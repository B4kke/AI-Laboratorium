"use client";

import type { ArenaSpec } from "@ai-lab/domain";
import { Check, Save, ShieldCheck, Sparkles, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type ArenaDraftPreviewProps = {
  draft: {
    lintWarnings: readonly string[];
    originatingPrompt: string;
    source: "local-safe-designer" | "model";
    spec: ArenaSpec;
  };
  onApply: () => void;
  onDiscard: () => void;
  onSaveTemplate: () => void;
  persistenceConfigured: boolean;
  saveNotice: string | null;
  saving: boolean;
};

function PayoffTable({ spec }: { spec: ArenaSpec }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-white/7">
      <table className="w-full min-w-[420px] border-collapse text-left text-[11px]">
        <thead className="bg-white/[0.035] text-muted-foreground">
          <tr>
            <th className="border-b border-white/7 p-2 font-medium">A \ B</th>
            {spec.actions.map((action) => (
              <th className="border-b border-white/7 p-2 font-medium" key={action.id}>
                {action.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {spec.actions.map((aAction) => (
            <tr key={aAction.id}>
              <th className="border-b border-white/5 p-2 font-medium text-foreground/90">
                {aAction.label}
              </th>
              {spec.actions.map((bAction) => {
                const rule = spec.payoffMatrix.find(
                  ({ aAction: a, bAction: b }) =>
                    a === aAction.id && b === bAction.id,
                );
                return (
                  <td
                    className="border-b border-white/5 p-2 text-muted-foreground"
                    key={bAction.id}
                    title={rule?.narrative}
                  >
                    <span className="font-mono text-cyan-100">
                      {rule?.aDelta ?? "?"} / {rule?.bDelta ?? "?"}
                    </span>
                    {rule?.narrative !== undefined ? (
                      <span className="mt-0.5 block text-[10px] leading-4 text-muted-foreground/80">
                        {rule.narrative}
                      </span>
                    ) : null}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ArenaDraftPreview({
  draft,
  onApply,
  onDiscard,
  onSaveTemplate,
  persistenceConfigured,
  saveNotice,
  saving,
}: ArenaDraftPreviewProps) {
  const { spec } = draft;
  return (
    <section
      aria-label="Forhåndsvisning av ny arena"
      className="glass-panel mb-5 rounded-2xl border border-cyan-300/16 bg-cyan-300/[0.025] p-4 sm:p-5"
    >
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="border-cyan-300/20 bg-cyan-300/[0.08] text-cyan-100" variant="outline">
              <ShieldCheck /> Validert ArenaSpec v{spec.version}
            </Badge>
            <Badge variant="outline">
              {draft.source === "model" ? "Modellforslag" : "Sikker lokal mal"}
            </Badge>
          </div>
          <h2 className="mt-2 text-lg font-semibold tracking-tight">{spec.title}</h2>
          <p className="mt-1 max-w-3xl text-xs leading-5 text-muted-foreground">
            {spec.description}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button onClick={onApply} size="sm">
            <Check /> Bruk i duell
          </Button>
          <Button
            disabled={!persistenceConfigured || saving}
            onClick={onSaveTemplate}
            size="sm"
            title={
              persistenceConfigured
                ? "Lagre arenaen som en versjonert mal"
                : "Krever DATABASE_URL for varig lagring"
            }
            variant="secondary"
          >
            <Save /> {saving ? "Lagrer…" : "Lagre mal"}
          </Button>
          <Button onClick={onDiscard} size="sm" variant="ghost">
            <Trash2 /> Forkast
          </Button>
        </div>
      </header>

      <div className="mt-4 grid gap-3 lg:grid-cols-3">
        <div className="rounded-xl border border-white/7 bg-black/15 p-3">
          <p className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
            Spillere
          </p>
          <ul className="mt-2 space-y-2 text-xs">
            {spec.players.map((player) => (
              <li key={player.id}>
                <span className="font-medium text-foreground">{player.name}</span>
                <span className="mt-0.5 block text-[10px] leading-4 text-muted-foreground">
                  {player.description}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-white/7 bg-black/15 p-3">
          <p className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
            Handlinger
          </p>
          <ul className="mt-2 space-y-2 text-xs">
            {spec.actions.map((action) => (
              <li key={action.id}>
                <span className="font-medium text-foreground">{action.label}</span>
                <span className="mt-0.5 block text-[10px] leading-4 text-muted-foreground">
                  {action.description}
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-white/7 bg-black/15 p-3">
          <p className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
            Budsjett
          </p>
          <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
            <div>
              <dt className="text-[10px] text-muted-foreground">Runder</dt>
              <dd className="font-mono text-cyan-100">{spec.rounds}</dd>
            </div>
            <div>
              <dt className="text-[10px] text-muted-foreground">Trekk</dt>
              <dd className="font-mono text-cyan-100">{spec.budgets.maxTurns}</dd>
            </div>
            <div>
              <dt className="text-[10px] text-muted-foreground">Meldingstegn</dt>
              <dd className="font-mono text-cyan-100">{spec.budgets.maxMessageCharacters}</dd>
            </div>
            <div>
              <dt className="text-[10px] text-muted-foreground">Kommunikasjon</dt>
              <dd className="font-mono text-cyan-100">
                {spec.communication.enabled ? "på" : "av"}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="rounded-xl border border-white/7 bg-black/15 p-3">
          <p className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
            Regler
          </p>
          <ol className="mt-2 space-y-1.5 text-xs leading-5 text-muted-foreground">
            {spec.rules.map((rule) => (
              <li className="flex gap-2" key={rule}>
                <span className="mt-1 size-1 shrink-0 rounded-full bg-cyan-200/70" />
                {rule}
              </li>
            ))}
          </ol>
        </div>
        <div>
          <p className="mb-2 text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
            Poengmatrise (A / B)
          </p>
          <PayoffTable spec={spec} />
        </div>
      </div>

      {draft.lintWarnings.length > 0 ? (
        <div className="mt-3 rounded-xl border border-amber-300/15 bg-amber-300/[0.045] p-3 text-[11px] leading-5 text-amber-100">
          <p className="flex items-center gap-2 font-medium">
            <Sparkles className="size-3.5" /> Advarsler fra lint
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {draft.lintWarnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {saveNotice !== null ? (
        <p className="mt-3 text-[11px] leading-5 text-emerald-200">{saveNotice}</p>
      ) : null}
    </section>
  );
}
