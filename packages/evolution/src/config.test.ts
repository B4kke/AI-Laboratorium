import fc from "fast-check";
import type { ArenaSpec } from "@ai-lab/domain";
import { describe, expect, it } from "vitest";

import {
  EvolutionRequestSchema,
  estimateProviderCalls,
  evolutionPopulationSchedule,
  survivorCountAfterGeneration,
} from "./config";

const baseRequest = {
  arenaId: "fangens-dilemma",
  concurrency: 4,
  defaultModel: { modelId: "default-free", providerId: "opencode-zen" as const },
  generationCount: 3,
  holdoutTrials: 6,
  mutationModel: { modelId: "mutator-free", providerId: "opencode-zen" as const },
  populationSize: 100,
  seed: "hundre-agenter",
  trialsPerCandidate: 2,
};

function arenaSpecFixture(): ArenaSpec {
  return {
    actions: [
      { description: "Deler ressursen", id: "del", label: "Del" },
      { description: "Beholder alt", id: "hold", label: "Hold" },
    ],
    budgets: { maxMessageCharacters: 240, maxRounds: 3, maxTurns: 6 },
    communication: { enabled: true, messagesPerRound: 1 },
    description: "En egendefinert arena.",
    id: "egen-arena",
    initialScore: 0,
    payoffMatrix: [
      { aAction: "del", aDelta: 3, bAction: "del", bDelta: 3, narrative: "Begge deler." },
      { aAction: "del", aDelta: 0, bAction: "hold", bDelta: 5, narrative: "A deler, B holder." },
      { aAction: "hold", aDelta: 5, bAction: "del", bDelta: 0, narrative: "A holder, B deler." },
      { aAction: "hold", aDelta: 1, bAction: "hold", bDelta: 1, narrative: "Begge holder." },
    ],
    players: [
      { description: "Spiller A", id: "a", name: "A" },
      { description: "Spiller B", id: "b", name: "B" },
    ],
    randomness: { seeded: true },
    rounds: 3,
    rules: ["Velg én handling per runde.", "Høyest poengsum vinner."],
    schemaVersion: "1.0",
    scoring: { drawAllowed: true, higherWins: true },
    title: "Egen arena",
    version: "1.0.0",
  };
}

describe("evolusjonskonfigurasjon", () => {
  it("støtter hundre ulike modelloverstyringer uten dupliserte API-nøkler", () => {
    const parsed = EvolutionRequestSchema.parse({
      ...baseRequest,
      slotOverrides: Array.from({ length: 100 }, (_, index) => ({
        index,
        model: {
          modelId: `modell-${index + 1}`,
          providerId: index % 2 === 0 ? "opencode-zen" : "nvidia-nim",
        },
      })),
    });
    expect(parsed.slotOverrides).toHaveLength(100);
    expect(new Set(parsed.slotOverrides.map(({ model }) => model?.modelId)).size).toBe(100);
  });

  it("avviser dupliserte eller ugyldige agentplasser", () => {
    expect(() =>
      EvolutionRequestSchema.parse({
        ...baseRequest,
        populationSize: 10,
        slotOverrides: [{ index: 1 }, { index: 1 }],
      }),
    ).toThrow();
    expect(() =>
      EvolutionRequestSchema.parse({
        ...baseRequest,
        populationSize: 10,
        slotOverrides: [{ index: 10 }],
      }),
    ).toThrow();
  });

  it("viser et informativt kallestimat uten å gjøre det til et budsjett", () => {
    expect(estimateProviderCalls({ ...baseRequest, populationSize: 10 }, 8)).toBe(792);
  });

  it("lager en eliminasjonsplan som ender med én vinner", () => {
    expect(evolutionPopulationSchedule(10, 3)).toEqual([10, 7, 4]);
    expect(survivorCountAfterGeneration(10, 3, 0)).toBe(7);
    expect(survivorCountAfterGeneration(10, 3, 1)).toBe(4);
    expect(survivorCountAfterGeneration(10, 3, 2)).toBe(1);
  });

  it("bevarer eliminasjonsinvariantene for alle tillatte størrelser", () => {
    fc.assert(
      fc.property(
        fc.integer({ max: 100, min: 10 }),
        fc.integer({ max: 100, min: 1 }),
        (populationSize, generationCount) => {
          const schedule = evolutionPopulationSchedule(populationSize, generationCount);
          expect(schedule).toHaveLength(generationCount);
          expect(schedule[0]).toBe(populationSize);
          for (const [index, activeAgents] of schedule.entries()) {
            expect(activeAgents).toBeGreaterThanOrEqual(2);
            expect(activeAgents).toBeLessThanOrEqual(populationSize);
            if (index > 0) expect(activeAgents).toBeLessThanOrEqual(schedule[index - 1] ?? 0);
          }

          const survivors = Array.from({ length: generationCount }, (_, generationNumber) =>
            survivorCountAfterGeneration(populationSize, generationCount, generationNumber),
          );
          expect(survivors.at(-1)).toBe(1);
          for (let index = 1; index < survivors.length; index += 1) {
            expect(survivors[index]).toBeLessThanOrEqual(survivors[index - 1] ?? 0);
          }
        },
      ),
      { numRuns: 500 },
    );
  }, 30_000);

  it("krever sidebyttede evalueringspar", () => {
    expect(() => EvolutionRequestSchema.parse({ ...baseRequest, trialsPerCandidate: 3 })).toThrow();
    expect(() => EvolutionRequestSchema.parse({ ...baseRequest, holdoutTrials: 5 })).toThrow();
  });

  it("krever nøyaktig én av innebygd arena-ID og egen arena-spec", () => {
    expect(() =>
      EvolutionRequestSchema.parse({ ...baseRequest, arenaId: undefined }),
    ).toThrow();
    expect(() =>
      EvolutionRequestSchema.parse({ ...baseRequest, arenaSpec: arenaSpecFixture() }),
    ).toThrow();
    const parsed = EvolutionRequestSchema.parse({
      ...baseRequest,
      arenaId: undefined,
      arenaSpec: arenaSpecFixture(),
    });
    expect(parsed.arenaSpec?.id).toBe("egen-arena");
  });
});
