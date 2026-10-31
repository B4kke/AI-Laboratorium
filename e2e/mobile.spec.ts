import { expect, test } from "@playwright/test";

async function viewportOverflow(page: import("@playwright/test").Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}

test("mobil: designer, forhåndsvisning og duell uten horisontal overløp", async ({
  isMobile,
  page,
}) => {
  test.skip(!isMobile, "Kjøres bare i mobilprosjektet");
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });

  await page.goto("/");
  await expect(page.getByText("AI-Laboratorium", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Arenaen er klar")).toBeVisible();
  await expect(page.getByRole("button", { name: "Start hurtigduell" })).toBeVisible();
  expect(await viewportOverflow(page)).toBeLessThanOrEqual(1);

  // Navigation drawer must open and change views on a narrow viewport.
  await page.getByRole("button", { name: "Åpne navigasjon" }).click();
  const agentsNavigation = page.getByRole("button", { name: "Agenter" });
  await expect(agentsNavigation).toBeInViewport();
  await agentsNavigation.click();
  await expect(page.getByRole("heading", { name: "Agentbibliotek", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Åpne navigasjon" }).click();
  await page.getByRole("button", { name: "Duell" }).click();
  await expect(page.getByRole("button", { name: "Arenadesigner" })).toBeVisible();

  await page.getByRole("button", { name: "Arenadesigner" }).click();
  await page
    .getByRole("textbox", { name: "Beskriv en ny arena" })
    .fill("To AI-er forhandler om en knapp energireserve og kan samarbeide eller sikre seg selv.");
  await page.getByRole("button", { name: "Lag validert arena" }).click();

  const preview = page.getByRole("region", { name: "Forhåndsvisning av ny arena" });
  await expect(preview).toBeVisible();
  await expect(preview.getByText(/Validert ArenaSpec/)).toBeVisible();
  expect(await viewportOverflow(page)).toBeLessThanOrEqual(1);

  await preview.getByRole("button", { name: "Bruk i duell" }).click();
  await page.getByRole("button", { name: "Start hurtigduell" }).click();
  await expect(
    page.getByText(/Direkte strøm|Avspilling pågår|Avspilling fullført/),
  ).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("button", { name: "Start hurtigduell" })).toBeEnabled();
  const afterDuel = page.getByRole("region", { name: "Etter duellen" });
  await expect(afterDuel).toBeVisible();
  const runSeries = afterDuel.getByRole("button", { name: "Kjør serie" });
  if (await runSeries.isDisabled()) {
    await expect(afterDuel.getByText(/krever PostgreSQL plus en kjørende worker/)).toBeVisible();
  } else {
    await expect(runSeries).toHaveAttribute("title", /Krever en kjørende worker/);
  }
  expect(await viewportOverflow(page)).toBeLessThanOrEqual(1);
  await expect(page.getByRole("alert", { name: "Feilmelding" })).toHaveCount(0);
  expect(consoleErrors).toEqual([]);
});
