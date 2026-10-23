"use client";

import {
  BarChart3,
  Beaker,
  Dna,
  Layout,
  LayoutGrid,
  Shield,
  Settings,
  Sword,
} from "lucide-react";
import { useState } from "react";

import { builtInArenas } from "@ai-lab/arena";
import { Playground } from "@/components/laboratory/playground";
import { EvolutionPanel } from "@/components/laboratory/evolution-panel";
import { AgentsPage } from "@/components/laboratory/agents-page";
import { ReportsPage } from "@/components/laboratory/reports-page";

type ShellView = "duel" | "evolution" | "agents" | "reports" | "settings";

function viewComponent(view: ShellView): React.ReactNode {
  switch (view) {
    case "duel":
      return <PlaygroundView />;
    case "evolution":
      return <EvolutionView />;
    case "agents":
      return <AgentsPage />;
    case "reports":
      return <ReportsPage />;
    case "settings":
      return <SettingsPage />;
    default:
      return <PlaygroundView />;
  }
}

function PlaygroundView() {
  return <Playground initialArenas={builtInArenas} inShell={true} />;
}

function EvolutionView() {
  return null;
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
      <div className="rounded-xl border border-white/7 bg-white/[0.02] p-6 text-center text-white/40 text-sm">
        Innstillinger oppbygges i neste iterasjon.
      </div>
    </div>
  );
}

export function Shell() {
  const [view, setView] = useState<ShellView>("duel");
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const navItems: { id: ShellView; label: string; icon: React.ElementType }[] = [
    { id: "duel", label: "Duell", icon: Sword },
    { id: "evolution", label: "Evolusjon", icon: Dna },
    { id: "agents", label: "Agenter", icon: Shield },
    { id: "reports", label: "Rapporter", icon: BarChart3 },
    { id: "settings", label: "Innstillinger", icon: Settings },
  ];

  const isMobile =
    typeof window !== "undefined" && window.innerWidth < 768;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#080a10] text-white font-sans">
      {/* Sidebar */}
      <aside
        className={`transition-transform duration-200 z-20 flex flex-col w-64 shrink-0 border-r border-white/6 bg-[#0a0d17]/60 backdrop-blur-md ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-label="Hovednavigasjon"
      >
        <div className="flex items-center gap-2 h-12 px-5 border-b border-white/6">
          <div className="size-6 rounded-lg border border-cyan-300/20 bg-cyan-300/[0.08] flex items-center justify-center text-cyan-200">
            <Beaker className="size-4" />
          </div>
          <span className="font-semibold text-sm tracking-tight">AI-Laboratorium</span>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const active = view === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setView(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                  active
                    ? "bg-white/8 text-white border border-white/10"
                    : "text-white/60 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon className="size-5 shrink-0" />
                <span className="font-medium">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/6">
          <p className="text-[10px] text-white/40 mb-3">Kjøring</p>
          <div className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-xs text-white/70">System klar</span>
          </div>
        </div>

        {sidebarOpen && (
          <button
            onClick={() => setSidebarOpen(false)}
            className="mt-3 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-xs text-white/60 hover:bg-white/5 hover:text-white border border-white/6"
          >
            <Layout className="size-4 shrink-0" /> Skjul navigasjon
          </button>
        )}
      </aside>

      {/* Mobile overlay for sidebar */}
      {isMobile && sidebarOpen && (
        <div
          className="fixed inset-0 z-10 bg-black/60 backdrop-blur-sm"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden relative">
        {/* Top bar on mobile only */}
        {isMobile && (
          <header className="flex items-center gap-2 h-12 px-4 border-b border-white/6 bg-[#080a10]/80 backdrop-blur-md shrink-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-white/70 hover:bg-white/5 hover:text-white"
              aria-label="Åpne navigasjon"
            >
              <LayoutGrid className="size-5" />
            </button>
            <span className="font-semibold text-sm truncate flex-1">
              {view.charAt(0).toUpperCase() + view.slice(1)}
            </span>
          </header>
        )}

        <main className="flex-1 overflow-y-auto p-6 sm:p-8 relative">
          {viewComponent(view)}
        </main>
      </div>
    </div>
  );
}
