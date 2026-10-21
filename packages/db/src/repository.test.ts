import { createAgentSnapshot, createGenome, createMemorySnapshot } from "@ai-lab/agents";
import { ArenaTemplateSchema, EventEnvelopeSchema } from "@ai-lab/domain";
import { newDb } from "pg-mem";
import type { Pool } from "pg";
import { describe, expect, it } from "vitest";

import { LaboratoryRepository } from "./repository";

async function repositoryWithPoolFixture() {
  const database = newDb({ autoCreateForeignKeyIndices: true });
  const adapter = database.adapters.createPg();
  const pool = new adapter.Pool() as unknown as Pool;
  const repository = new LaboratoryRepository(pool);
  await repository.ensureSchema();
  return { pool, repository };
}

async function repositoryFixture() {
  return (await repositoryWithPoolFixture()).repository;
}

function snapshotFixture(generation = 0) {
  const agentId = "agent_persistent-test" as const;
  const genome = createGenome({
    communicationPolicy: "Svar konkret til motparten.",
    generation,
    objectives: ["Maksimer robust gevinst."],
    parentIds: [],
    riskProfile: 0.4,
    soul: `Jeg er en persistent agent i generasjon ${generation}.`,
  });
  const memory = createMemorySnapshot(agentId, 4_000, {
    clock: () => new Date(`2026-08-21T20:0${generation}:00.000Z`),
    generation,
  });
  return createAgentSnapshot({
    agentId,
    clock: () => new Date(`2026-08-21T20:0${generation}:00.000Z`),
    genome,
    memory,
    modelId: "nvidia/nemotron-test",
    name: "Agent vedvarende",
    providerId: "nvidia-nim",
    strategy: "adaptive",
  });
}

function arenaTemplateFixture() {
  const spec = {
    actions: [
      { description: "Del ressursen", id: "share", label: "Del" },
      { description: "Behold alt selv", id: "hoard", label: "Behold" },
    ],
    budgets: { maxMessageCharacters: 240, maxRounds: 4, maxTurns: 8 },
    communication: { enabled: true, messagesPerRound: 1 },
    description: "En liten testarena for maler.",
    id: "mal-testarena",
    initialScore: 0,
    payoffMatrix: [
      { aAction: "share", aDelta: 3, bAction: "share", bDelta: 3, narrative: "Begge deler." },
      { aAction: "share", aDelta: 0, bAction: "hoard", bDelta: 5, narrative: "A deler, B beholder." },
      { aAction: "hoard", aDelta: 5, bAction: "share", bDelta: 0, narrative: "A beholder, B deler." },
      { aAction: "hoard", aDelta: 1, bAction: "hoard", bDelta: 1, narrative: "Begge beholder." },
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
    title: "Mal-testarena",
    version: "1.0.0",
  } as const;
  return ArenaTemplateSchema.parse({
    createdAt: "2026-08-21T20:00:00.000Z",
    designerProviderId: "nvidia-nim",
    designerModelId: "nvidia/nemotron-test",
    id: "arena_template_test",
    originatingPrompt: "To agenter deler en knapp ressurs.",
    source: "model",
    spec,
    validationVersion: "1.0",
  });
}

describe("LaboratoryRepository", () => {
  it("lagrer immutable agentversjoner og peker agenten på siste snapshot", async () => {
    const repository = await repositoryFixture();
    const first = snapshotFixture(0);
    const second = snapshotFixture(1);

    const created = await repository.saveAgentSnapshot(first);
    await repository.saveAgentSnapshot(second);

    expect(created.serialNumber).toBe(1);
    expect((await repository.getAgentSnapshot(first.agentId, first.id))?.genome.soul).toBe(
      first.genome.soul,
    );
    expect((await repository.getAgentSnapshot(first.agentId))?.id).toBe(second.id);
    expect((await repository.listAgentSnapshots(first.agentId)).map(({ id }) => id)).toEqual([
      first.id,
      second.id,
    ]);
    expect((await repository.getAgentListItemBySerialNumber(1))?.agentId).toBe(first.agentId);
    expect(await repository.listAgents()).toEqual([
      expect.objectContaining({
        agentId: first.agentId,
        currentSnapshotId: second.id,
        generation: 1,
      }),
    ]);
    expect(await repository.getLatestChampionSnapshot()).toBeNull();
    await repository.updateAgentStatus(first.agentId, "champion");
    expect((await repository.getLatestChampionSnapshot())?.id).toBe(second.id);

    await repository.close();
  });

  it("oppretter en persistent Evolution-jobb som kan leses igjen", async () => {
    const repository = await repositoryFixture();
    const job = await repository.enqueueEvolution(
      { generationCount: 12, populationSize: 20 },
      new Date("2026-08-21T20:00:00.000Z"),
    );

    expect(job.status).toBe("queued");
    await expect(repository.getEvolutionJob(job.id)).resolves.toMatchObject({
      id: job.id,
      input: { generationCount: 12, populationSize: 20 },
      status: "queued",
    });

    await repository.close();
  });

  it("binder heartbeat og fullføring til workeren som eier leasen", async () => {
    const { pool, repository } = await repositoryWithPoolFixture();
    const job = await repository.enqueueEvolution(
      { generationCount: 2 },
      new Date("2026-08-21T20:00:00.000Z"),
    );
    await pool.query(
      `UPDATE evolution_jobs
       SET status='running', lease_owner='worker-a', leased_at=now()
       WHERE id=$1`,
      [job.id],
    );

    await expect(repository.heartbeatEvolution(job.id, "worker-b")).resolves.toBe(false);
    await expect(repository.heartbeatEvolution(job.id, "worker-a")).resolves.toBe(true);
    await expect(repository.completeEvolution(job.id, "worker-b", { winner: "feil" })).resolves.toBe(
      false,
    );
    await expect(repository.completeEvolution(job.id, "worker-a", { winner: "riktig" })).resolves.toBe(
      true,
    );
    await expect(repository.getEvolutionJob(job.id)).resolves.toMatchObject({
      result: { winner: "riktig" },
      status: "completed",
    });

    await repository.close();
  });

  it("lagrer idempotente, resumérbare steg", async () => {
    const { pool, repository } = await repositoryWithPoolFixture();
    const job = await repository.enqueueEvolution(
      { generationCount: 3, populationSize: 10 },
      new Date("2026-08-21T20:00:00.000Z"),
    );
    await pool.query(
      `UPDATE evolution_jobs SET status='running', lease_owner='worker-resume' WHERE id=$1`,
      [job.id],
    );

    await repository.saveEvolutionStep(job.id, "mutation-step-1", "mutation", {
      child: "første",
    });
    await repository.saveEvolutionStep(job.id, "mutation-step-1", "mutation", {
      child: "motstridende",
    });
    await expect(
      repository.getEvolutionStep<{ child: string }>(job.id, "mutation-step-1", "mutation"),
    ).resolves.toMatchObject({ payload: { child: "første" } });
    await expect(repository.listEvolutionJobs()).resolves.toEqual([
      expect.objectContaining({ id: job.id, status: "running" }),
    ]);

    await repository.close();
  });

  it("viser faktiske agentreplikker før duellen er ferdiglagret", async () => {
    const repository = await repositoryFixture();
    const job = await repository.enqueueEvolution(
      { generationCount: 2, populationSize: 10 },
      new Date("2026-08-21T20:00:00.000Z"),
    );
    const event = EventEnvelopeSchema.parse({
      actorId: "agent_live-a",
      arenaVersion: "1.0.0",
      id: "event_live-decision",
      matchId: "match_live-duel",
      occurredAt: "2026-08-21T20:00:01.000Z",
      payload: {
        actorName: "Agent 382",
        round: 1,
        trace: {
          actionId: "cooperate",
          confidence: 0.8,
          goal: "Test livefeed",
          message: "Jeg svarer deg direkte.",
          observation: "Runde 1",
          rationale: "SOUL.md prioriterer et konkret svar.",
        },
      },
      schemaVersion: "1.0",
      seed: "live-seed",
      sequence: 2,
      type: "agent.decided",
    });

    await repository.saveEvolutionFeedEvent(job.id, "evaluation-live", 0, event);
    await repository.saveEvolutionFeedEvent(job.id, "evaluation-live", 0, event);

    await expect(repository.listEvolutionFeed(job.id)).resolves.toEqual([
      {
        actionId: "cooperate",
        actorName: "Agent 382",
        generationNumber: 0,
        matchId: "match_live-duel",
        message: "Jeg svarer deg direkte.",
        rationale: "SOUL.md prioriterer et konkret svar.",
        round: 1,
      },
    ]);

    await repository.close();
  });

  it("lar ikke en forsinket eldre snapshot rulle current-versjonen tilbake", async () => {
    const repository = await repositoryFixture();
    const first = snapshotFixture(0);
    const second = snapshotFixture(1);

    await repository.saveAgentSnapshot(second);
    await repository.saveAgentSnapshot(first);

    expect((await repository.getAgentSnapshot(first.agentId))?.id).toBe(second.id);
    expect((await repository.getAgentListItem(first.agentId))?.generation).toBe(1);
    expect(await repository.getAgentSnapshot(first.agentId, first.id)).not.toBeNull();

    await repository.close();
  });

  it("lagrer og lister versjonerte arena-maler", async () => {
    const repository = await repositoryFixture();
    const template = arenaTemplateFixture();

    await repository.saveArenaTemplate(template);
    await expect(repository.listArenaTemplates()).resolves.toEqual([template]);

    const updated = ArenaTemplateSchema.parse({
      ...template,
      originatingPrompt: "Oppdatert beskrivelse av den samme malen.",
    });
    await repository.saveArenaTemplate(updated);
    await expect(repository.listArenaTemplates()).resolves.toEqual([updated]);

    await repository.close();
  });

  it("boots et lokalt pgmem-repositorium via createLaboratoryRepository", async () => {
    const { createLaboratoryRepository, ensureRepositorySchema } = await import("./repository");
    const repository = await createLaboratoryRepository("pgmem:local").then(ensureRepositorySchema);
    const snapshot = snapshotFixture(0);

    await repository.saveAgentSnapshot(snapshot);

    expect(await repository.getAgentSnapshot(snapshot.agentId)).not.toBeNull();
    await repository.close();
  });
});
