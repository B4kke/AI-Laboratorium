import { describe, expect, it } from "vitest";

import { evaluateBenchmark, evaluateDuels, updateElo, wilsonInterval } from "./index";

describe("statistisk evaluering", () => {
  it("gir kjent Wilson-intervall for 50 av 100", () => {
    const interval = wilsonInterval(50, 100);
    expect(interval.lower).toBeCloseTo(0.4038, 3);
    expect(interval.upper).toBeCloseTo(0.5962, 3);
  });

  it("oppdaterer lik Elo symmetrisk", () => {
    expect(updateElo(1_500, 1_500, 1)).toEqual({ a: 1_512, b: 1_488 });
  });

  it("oppsummerer dueller uten å skjule utvalgsstørrelsen", () => {
    const results = [
      { scores: { a: 5, b: 3 }, winner: "a" },
      { scores: { a: 2, b: 2 }, winner: "draw" },
      { scores: { a: 1, b: 4 }, winner: "b" },
    ] as never;
    const evaluation = evaluateDuels(results, "a");
    expect(evaluation).toMatchObject({ draws: 1, losses: 1, sampleCount: 3, wins: 1 });
    expect(evaluation.averageMargin).toBeCloseTo(-1 / 3);
  });

  it("oppsummerer Best-of-N på tvers av sidebytte", () => {
    const evaluation = evaluateBenchmark([
      { agentASide: "a", result: { scores: { a: 5, b: 3 }, winner: "a" } as never },
      { agentASide: "b", result: { scores: { a: 2, b: 6 }, winner: "b" } as never },
      { agentASide: "a", result: { scores: { a: 2, b: 2 }, winner: "draw" } as never },
      { agentASide: "b", result: { scores: { a: 7, b: 1 }, winner: "a" } as never },
    ]);
    expect(evaluation.agentA).toMatchObject({
      draws: 1,
      losses: 1,
      sampleCount: 4,
      sideCounts: { a: 2, b: 2 },
      wins: 2,
    });
    expect(evaluation.agentA.averageScore).toBeCloseTo(3.5);
    expect(evaluation.agentA.averageMargin).toBeCloseTo(0);
    expect(evaluation.sideBalance).toEqual({ a: 2, b: 2 });
  });
});
