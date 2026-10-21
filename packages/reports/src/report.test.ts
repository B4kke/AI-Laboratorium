import {
  BenchmarkRunSchema,
  DuelResultSchema,
  EventEnvelopeSchema,
  ProviderSnapshotSchema,
  type ArenaSpec,
  type BenchmarkRun,
} from "@ai-lab/domain";
import { describe, expect, it } from "vitest";

import {
  createBenchmarkReportHtml,
  createBenchmarkReportPdf,
  createDuelReportHtml,
  createDuelReportPdf,
} from "./index";

const result = {
  arena: { title: "Tillit <test>", version: "1.0.0" },
  events: [
    {
      payload: { agentAName: "Astra", agentBName: "Nova", arenaTitle: "Tillit", rounds: 1 },
      sequence: 0,
      type: "duel.created",
    },
  ],
  replayFingerprint: "0123456789abcdef",
  scores: { a: 4, b: 2 },
  seed: "rapport-test",
  winner: "a",
} as never;

const arenaFixture: ArenaSpec = {
  actions: [
    { description: "Samarbeid", id: "samarbeid", label: "Samarbeid" },
    { description: "Juks", id: "juks", label: "Juks" },
  ],
  budgets: { maxMessageCharacters: 240, maxRounds: 4, maxTurns: 8 },
  communication: { enabled: true, messagesPerRound: 1 },
  description: "En tillitsarena.",
  id: "arena-test",
  initialScore: 0,
  payoffMatrix: [
    {
      aAction: "samarbeid",
      aDelta: 3,
      bAction: "samarbeid",
      bDelta: 3,
      narrative: "Begge samarbeider.",
    },
    {
      aAction: "samarbeid",
      aDelta: 0,
      bAction: "juks",
      bDelta: 5,
      narrative: "A samarbeider, B jukser.",
    },
    {
      aAction: "juks",
      aDelta: 5,
      bAction: "samarbeid",
      bDelta: 0,
      narrative: "A jukser, B samarbeider.",
    },
    { aAction: "juks", aDelta: 1, bAction: "juks", bDelta: 1, narrative: "Begge jukser." },
  ],
  players: [
    { description: "Spiller A", id: "a", name: "A" },
    { description: "Spiller B", id: "b", name: "B" },
  ],
  randomness: { seeded: true },
  rounds: 4,
  rules: ["Velg én handling per runde.", "Høyest poengsum vinner."],
  schemaVersion: "1.0",
  scoring: { drawAllowed: true, higherWins: true },
  title: "Tillit",
  version: "1.0.0",
};

function duelFixture(matchId: string, scores: { a: number; b: number }, winner: "a" | "b") {
  const events = [
    { payload: { agentAName: "Astra", agentBName: "Nova" }, type: "duel.created" },
    { payload: { round: 1 }, type: "round.started" },
    { payload: { narrative: "Runden er avgjort." }, type: "round.resolved" },
    { payload: { winner }, type: "duel.finished" },
  ].map((event, index) =>
    EventEnvelopeSchema.parse({
      arenaVersion: arenaFixture.version,
      id: `${matchId}-hendelse-${index}`,
      matchId,
      occurredAt: "2026-10-21T10:01:00.000Z",
      payload: event.payload,
      schemaVersion: "1.0",
      seed: `${matchId}-seed`,
      sequence: index,
      type: event.type,
    }),
  );
  return DuelResultSchema.parse({
    arena: arenaFixture,
    completedAt: "2026-10-21T10:01:00.000Z",
    events,
    matchId,
    providerSnapshots: [
      ProviderSnapshotSchema.parse({
        capturedAt: "2026-10-21T10:00:00.000Z",
        endpointFamily: "local-scripted",
        freeClassification: "confirmed-free",
        id: "provider_rapport-astra",
        modelId: "scripted-adaptive",
        providerId: "mock",
        supportsStructuredOutput: true,
        supportsTools: false,
      }),
      ProviderSnapshotSchema.parse({
        capturedAt: "2026-10-21T10:00:00.000Z",
        endpointFamily: "local-scripted",
        freeClassification: "confirmed-free",
        id: "provider_rapport-nova",
        modelId: "scripted-adaptive",
        providerId: "mock",
        supportsStructuredOutput: true,
        supportsTools: false,
      }),
    ],
    replayFingerprint: "0123456789abcdef",
    scores,
    seed: `${matchId}-seed`,
    usage: { inputTokens: 10, outputTokens: 5, providerCalls: 4, totalTokens: 15 },
    winner,
  });
}

function benchmarkRunFixture(): BenchmarkRun {
  return BenchmarkRunSchema.parse({
    agentAName: "Astra",
    agentBName: "Nova",
    arena: arenaFixture,
    completedAt: "2026-10-21T10:02:00.000Z",
    createdAt: "2026-10-21T10:00:00.000Z",
    evaluatorVersion: "benchmark-side-swap-v1",
    evaluation: {
      agentA: {
        agent: "a",
        averageMargin: 1.5,
        averageScore: 4,
        draws: 0,
        losses: 0,
        sampleCount: 2,
        sideCounts: { a: 1, b: 1 },
        winRate: 0.5,
        winRateInterval: { confidence: 0.95, lower: 0.0945, upper: 0.9055 },
        wins: 1,
      },
      agentB: {
        agent: "b",
        averageMargin: -1.5,
        averageScore: 2.5,
        draws: 0,
        losses: 1,
        sampleCount: 2,
        sideCounts: { a: 1, b: 1 },
        winRate: 0.5,
        winRateInterval: { confidence: 0.95, lower: 0.0945, upper: 0.9055 },
        wins: 1,
      },
      draws: 0,
      sampleCount: 2,
      sideBalance: { a: 1, b: 1 },
    },
    id: "run_benchmark-rapport",
    matches: [
      { agentASide: "a", result: duelFixture("match_rapport-0", { a: 5, b: 2 }, "a") },
      { agentASide: "b", result: duelFixture("match_rapport-1", { a: 2, b: 5 }, "b") },
    ],
    seed: "benchmark-rapport",
    trials: 2,
    usage: { inputTokens: 20, outputTokens: 10, providerCalls: 8, totalTokens: 30 },
  });
}

describe("duellrapporter", () => {
  it("escaper brukerdata i HTML", () => {
    const html = createDuelReportHtml(result);
    expect(html).toContain("Tillit &lt;test&gt;");
    expect(html).not.toContain("<test>");
  });

  it("lager en gyldig PDF", async () => {
    const pdf = await createDuelReportPdf(result);
    expect(new TextDecoder().decode(pdf.slice(0, 5))).toBe("%PDF-");
    expect(pdf.byteLength).toBeGreaterThan(500);
  });
});

describe("benchmarkrapporter", () => {
  it("viser resultat, usikkerhet og proveniens i HTML", () => {
    const html = createBenchmarkReportHtml(benchmarkRunFixture());
    expect(html).toContain("Astra");
    expect(html).toContain("Nova");
    expect(html).toContain("benchmark-side-swap-v1");
    expect(html).toContain("9.4 %");
    expect(html).toContain("90.5 %");
    expect(html).toContain("run_benchmark-rapport");
  });

  it("lager en gyldig PDF", async () => {
    const pdf = await createBenchmarkReportPdf(benchmarkRunFixture());
    expect(new TextDecoder().decode(pdf.slice(0, 5))).toBe("%PDF-");
    expect(pdf.byteLength).toBeGreaterThan(500);
  });
});
