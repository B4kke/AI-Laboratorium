"use client";

import {
  BarChart3,
  Beaker,
  Dna,
  Menu,
  Settings,
  Shield,
  Sword,
  X,
} from "lucide-react";
import { useState } from "react";

import type { ArenaSpec } from "@ai-lab/domain";

import { AgentsPage } from "@/components/laboratory/agents-page";
import { Playground } from "@/components/laboratory/playground";
import { ReportsPage } from "@/components/laboratory/reports-page";

type ShellView = "duel" | "evolution" | "agents" | "reports" | "settings";

const navItems: readonly { icon: React.ElementType; id: ShellView; label: string }[] = [
  { id: "duel", label: "Duell", icon: Sword },
  { id: "evolution", label: "Evolusjon", icon: Dna },
  { id: "agents", label: "Agenter", icon: Shield },
  { id: "reports", label: "Rapporter", icon: BarChart3 },
  { id: "settings", label: "Innstillinger", icon: Settings },
];

function viewLabel(view: ShellView): string {
  return navItems.find((entry) => entry.id === view)?.label ?? "AI-Laboratorium";
}

function SettingsPage() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Settings className="size-5 text-cyan-200" />
        <h2 className="text-lg font-semibold">Innstillinger</h2>
      </div>
      <p className="text-sm text-white/50">
        Systeminnstillinger, tilgangskontroll og eksperimentinnstillinger.
      </p>
      <div className="rounded-xl border border-white/7 bg-white/[0.02] p-6 text-center text-sm text-white/40">
        Innstillinger oppbygges i neste iterasjon.
      </div>
    </div>
  );
}

export function Shell({ initialArenas }: { initialArenas: readonly ArenaSpec[] }) {
  const [view, setView] = useState<ShellView>("duel");
  const [navOpen, setNavOpen] = useState(false);

  function selectView(next: ShellView) {
    setView(next);
    setNavOpen(false);
  }

  const isLaboratoryView = view === "duel" || view === "evolution";

  return (
    <div className="flex h-dvh min-h-dvh w-full overflow-hidden bg-[#080a10] text-white">
      <button
        aria-hidden={!navOpen}
        aria-label="Lukk navigasjon"
        className={`fixed inset-0 z-40 bg-black/60 backdrop-blur-sm transition-opacity md:hidden ${
          navOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={() => setNavOpen(false)}
        tabIndex={navOpen ? 0 : -1}
        type="button"
      />

      <aside
        aria-label="Hovednavigasjon"
        className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-white/6 bg-[#0a0d17] transition-transform duration-200 md:static md:z-auto md:w-64 md:max-w-none md:translate-x-0 md:bg-[#0a0d17]/60 md:backdrop-blur-md ${
          navOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-white/6 px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="grid size-7 shrink-0 place-items-center rounded-lg border border-cyan-300/20 bg-cyan-300/[0.08] text-cyan-200">
              <Beaker className="size-4" />
            </div>
            <h2 className="truncate text-sm font-semibold tracking-tight">AI-Laboratorium</h2>
          </div>
          <button
            aria-label="Lukk navigasjon"
            className="grid size-9 place-items-center rounded-lg text-white/60 hover:bg-white/5 hover:text-white md:hidden"
            onClick={() => setNavOpen(false)}
            type="button"
          >
            <X className="size-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems.map((item) => {
            const active = view === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                aria-current={active ? "page" : undefined}
                className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors ${
                  active
                    ? "border-white/10 bg-white/[0.08] text-white"
                    : "border-transparent text-white/60 hover:bg-white/5 hover:text-white"
                }`}
                onClick={() => selectView(item.id)}
                type="button"
              >
                <Icon className="size-5 shrink-0" />
                <span className="font-medium">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/6 p-4">
          <p className="mb-3 text-[10px] tracking-[0.14em] text-white/40 uppercase">Kjøring</p>
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-emerald-400" />
            <span className="text-xs text-white/70">System klar</span>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b border-white/6 bg-[#080a10]/85 px-2 backdrop-blur-md md:hidden">
          <button
            aria-label="Åpne navigasjon"
            className="grid size-10 shrink-0 place-items-center rounded-lg text-white/70 hover:bg-white/5 hover:text-white"
            onClick={() => setNavOpen(true)}
            type="button"
          >
            <Menu className="size-5" />
          </button>
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{viewLabel(view)}</span>
          <div className="grid size-8 shrink-0 place-items-center rounded-lg border border-cyan-300/20 bg-cyan-300/[0.08] text-cyan-200">
            <Beaker className="size-4" />
          </div>
        </header>

        <main className="min-w-0 flex-1 overflow-y-auto overscroll-contain">
          {isLaboratoryView ? (
            <div id="laboratorie-navigasjon" className="mx-auto w-full max-w-[1720px] p-3 pb-8 sm:p-5 lg:p-8">
              <Playground initialArenas={initialArenas} inShell mode={view} onModeChange={selectView} />
            </div>
          ) : (
            <div className="mx-auto w-full max-w-[1100px] p-4 py-6 sm:p-6 lg:p-8">
              {view === "agents" ? <AgentsPage /> : null}
              {view === "reports" ? <ReportsPage /> : null}
              {view === "settings" ? <SettingsPage /> : null}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
