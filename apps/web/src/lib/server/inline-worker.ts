import { createJobRunner } from "@ai-lab/worker";

import { getLaboratoryRepository, isDatabaseConfigured } from "./database";

/**
 * Lokal utviklingsmodus: kjører køjobber i web-prosessen.
 *
 * I produksjon er webappen kontrollplan og jobbene kjøres i en egen worker.
 * Lokalt er det ofte upraktisk å ha to prosesser mot samme database, så
 * `INLINE_WORKER=true` lar webappen plukke opp jobber selv. Modusen er
 * uttrykkelig avgrenset til lokal utvikling: i produksjon ville en lang
 * HTTP-prosess blitt avsluttet av verten midt i et løp.
 */
export function isInlineWorkerEnabled(): boolean {
  if (process.env.INLINE_WORKER !== "true") return false;
  if (process.env.NODE_ENV === "production") {
    console.warn(
      JSON.stringify({
        level: "warn",
        message: "INLINE_WORKER er ignorert i produksjon; kjør en egen worker.",
      }),
    );
    return false;
  }
  return true;
}

let started = false;

export async function ensureInlineWorker(): Promise<void> {
  if (started || !isInlineWorkerEnabled() || !isDatabaseConfigured()) return;
  started = true;
  const workerId = `inline-${process.pid}-${crypto.randomUUID()}`;
  const runner = createJobRunner({ workerId });
  console.log(
    JSON.stringify({ level: "info", message: "inline-worker-start", workerId }),
  );
  void (async () => {
    while (true) {
      try {
        const repository = await getLaboratoryRepository();
        const job = await repository.claimEvolutionJob(workerId);
        if (job === null) {
          await new Promise((resolve) => setTimeout(resolve, 2_000));
          continue;
        }
        await runner.run(repository, job);
      } catch (error) {
        console.error(
          JSON.stringify({
            error: error instanceof Error ? error.message : String(error),
            level: "error",
            message: "inline-worker-feil",
          }),
        );
        await new Promise((resolve) => setTimeout(resolve, 5_000));
      }
    }
  })();
}
