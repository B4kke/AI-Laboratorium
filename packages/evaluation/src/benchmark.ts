import type { DuelResult } from "@ai-lab/domain";

import { wilsonInterval, type ConfidenceInterval } from "./statistics";

export type BenchmarkMatch = {
  /** Hvilken rolle agent A spilte i denne kampen. */
  agentASide: "a" | "b";
  result: DuelResult;
};

export type AgentBenchmarkEvaluation = {
  agent: "a" | "b";
  averageMargin: number;
  averageScore: number;
  draws: number;
  losses: number;
  sampleCount: number;
  sideCounts: { a: number; b: number };
  winRate: number;
  winRateInterval: ConfidenceInterval;
  wins: number;
};

export type DuelBenchmarkEvaluation = {
  agentA: AgentBenchmarkEvaluation;
  agentB: AgentBenchmarkEvaluation;
  draws: number;
  sampleCount: number;
  sideBalance: { a: number; b: number };
};

function evaluateAgent(
  matches: readonly BenchmarkMatch[],
  agent: "a" | "b",
): AgentBenchmarkEvaluation {
  if (matches.length === 0) {
    throw new Error("Benchmark-evalueringen krever minst én fullført duell");
  }
  const sideCounts = { a: 0, b: 0 };
  let wins = 0;
  let draws = 0;
  let losses = 0;
  let scoreSum = 0;
  let marginSum = 0;
  for (const match of matches) {
    const ownSide =
      agent === "a" ? match.agentASide : match.agentASide === "a" ? "b" : "a";
    const opponentSide = ownSide === "a" ? "b" : "a";
    sideCounts[ownSide] += 1;
    scoreSum += match.result.scores[ownSide];
    marginSum += match.result.scores[ownSide] - match.result.scores[opponentSide];
    if (match.result.winner === "draw") {
      draws += 1;
    } else if (match.result.winner === ownSide) {
      wins += 1;
    } else {
      losses += 1;
    }
  }
  return {
    agent,
    averageMargin: marginSum / matches.length,
    averageScore: scoreSum / matches.length,
    draws,
    losses,
    sampleCount: matches.length,
    sideCounts,
    winRate: wins / matches.length,
    winRateInterval: wilsonInterval(wins, matches.length),
    wins,
  };
}

/**
 * Oppsummerer Best-of-N på tvers av sidebytte. Resultatene lagres per
 * arena-rolle ("a"/"b"), så evalueringen må vite hvilken rolle agent A hadde
 * i hver kamp. Da kan samme agent sammenlignes rettferdig selv om sidene
 * byttes mellom kampene.
 */
export function evaluateBenchmark(
  matches: readonly BenchmarkMatch[],
): DuelBenchmarkEvaluation {
  if (matches.length === 0) {
    throw new Error("Benchmark-evalueringen krever minst én fullført duell");
  }
  const sideBalance = { a: 0, b: 0 };
  for (const match of matches) sideBalance[match.agentASide] += 1;
  const draws = matches.filter(({ result }) => result.winner === "draw").length;
  return {
    agentA: evaluateAgent(matches, "a"),
    agentB: evaluateAgent(matches, "b"),
    draws,
    sampleCount: matches.length,
    sideBalance,
  };
}
