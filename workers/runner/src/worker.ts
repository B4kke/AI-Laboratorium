import {
  createLaboratoryRepository,
  ensureRepositorySchema,
} from "@ai-lab/db";
import { createJobRunner } from "@ai-lab/worker";

const workerId = `runner-${process.pid}-${crypto.randomUUID()}`;

function databaseUrl(): string {
  const value = process.env.DATABASE_URL?.trim();
  if (value === undefined || value.length === 0) {
    throw new Error("Evolution-worker krever DATABASE_URL");
  }
  return value;
}

async function pause(milliseconds: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function main(): Promise<void> {
  const repository = await ensureRepositorySchema(await createLaboratoryRepository(databaseUrl()));
  const runner = createJobRunner({ workerId });
  const stop = () => {
    runner.stop("Worker stopper; jobben fortsetter fra lagrede steg");
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);
  console.log(JSON.stringify({ level: "info", message: "worker-ready", workerId }));
  try {
    while (!runner.isStopping()) {
      const job = await repository.claimEvolutionJob(workerId);
      if (job === null) {
        await pause(2_000);
        continue;
      }
      await runner.run(repository, job);
    }
  } finally {
    await repository.close();
  }
}

await main();
