import { expect, test } from "@playwright/test";

test("åpner laboratoriet, validerer designer og kjører en lokal duell", async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });

  await page.goto("/");

  await expect(page.getByText("AI-Laboratorium", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Arenaen er klar")).toBeVisible();

  await page.getByRole("button", { name: "Arenadesigner" }).click();
  const idea = page.getByRole("textbox", { name: "Beskriv en ny arena" });
  const createArena = page.getByRole("button", { name: "Lag validert arena" });
  await idea.fill("for kort");
  await expect(createArena).toBeDisabled();
  await expect(page.getByText("Beskriv arenaen med minst 12 tegn")).toBeVisible();
  await idea.fill("To AI-er fordeler en knapp energireserve over flere runder.");
  await expect(createArena).toBeEnabled();

  await createArena.click();
  const preview = page.getByRole("region", { name: "Forhåndsvisning av ny arena" });
  await expect(preview).toBeVisible();
  await expect(preview.getByText(/Validert ArenaSpec/)).toBeVisible();
  await expect(preview.getByRole("table")).toBeVisible();
  await preview.getByRole("button", { name: "Bruk i duell" }).click();
  await expect(preview).toHaveCount(0);

  await page.getByRole("button", { name: "Start hurtigduell" }).click();
  await expect(
    page.getByText(/Direkte strøm|Avspilling pågår|Avspilling fullført/),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("button", { name: "Start hurtigduell" })).toBeEnabled();

  // Series availability depends on the configured database/worker runtime.
  const afterDuel = page.getByRole("region", { name: "Etter duellen" });
  await expect(afterDuel).toBeVisible();
  const runSeries = afterDuel.getByRole("button", { name: "Kjør serie" });
  if (await runSeries.isDisabled()) {
    await expect(afterDuel.getByText(/krever PostgreSQL plus en kjørende worker/)).toBeVisible();
  } else {
    await expect(runSeries).toHaveAttribute("title", /Krever en kjørende worker/);
  }
  await expect(afterDuel.getByRole("button", { name: "Ny startverdi + kjør" })).toBeEnabled();

  // Next.js har en innebygd, tom route-announcer med role="alert". Testen
  // skal bare avvise appens egne, synlige feilmeldinger.
  await expect(page.getByRole("alert", { name: "Feilmelding" })).toHaveCount(0);
  expect(consoleErrors).toEqual([]);
});
