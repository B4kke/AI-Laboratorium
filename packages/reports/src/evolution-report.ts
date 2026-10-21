import type { StoredEvolutionResult } from "@ai-lab/evolution";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function percent(value: number): string {
  return `${(value * 100).toFixed(1)} %`;
}

function signed(value: number): string {
  return `${value > 0 ? "+" : ""}${value.toFixed(2)}`;
}

function generationRows(result: StoredEvolutionResult): string {
  return result.generations
    .map(
      (generation) =>
        `<tr><td>${generation.generation.number + 1}</td><td>${generation.activePopulationSize}</td><td>${signed(generation.bestFitness)}</td><td>${signed(generation.meanFitness)}</td><td>${generation.survivorCount}</td><td>${generation.eliminatedCount}</td><td>${generation.mutationCount}</td></tr>`,
    )
    .join("");
}

function mutationRows(result: StoredEvolutionResult): string {
  return result.recentMutations
    .map(
      (mutation) =>
        `<tr><td>${escapeHtml(mutation.mutationOperator)}</td><td>${escapeHtml(mutation.summary)}</td><td>${escapeHtml(mutation.selfReflectionSummary)}</td><td>${mutation.changedFiles.map((file) => escapeHtml(file)).join(", ")}</td><td>${mutation.memoryWriteCount}</td></tr>`,
    )
    .join("");
}

function providerList(result: StoredEvolutionResult): string {
  if (result.providerSnapshots.length === 0) return "<li>Ingen provider-snapshots lagret.</li>";
  return result.providerSnapshots
    .map(
      (snapshot) =>
        `<li>${escapeHtml(snapshot.providerId)} · ${escapeHtml(snapshot.modelId)} (${escapeHtml(snapshot.freeClassification)}, ${escapeHtml(snapshot.endpointFamily)})</li>`,
    )
    .join("");
}

export function createEvolutionReportHtml(result: StoredEvolutionResult): string {
  const decision = result.championDecision;
  const reasons = decision.reasons.map((reason) => `<li>${escapeHtml(reason)}</li>`).join("");
  return `<!doctype html>
<html lang="nb"><head><meta charset="utf-8"><title>Evolusjonsrapport – ${escapeHtml(result.experiment.name)}</title>
<style>body{font:16px/1.55 system-ui;max-width:900px;margin:40px auto;padding:0 24px;color:#18181b}h1{font-size:32px}h2{font-size:20px;margin-top:32px}dl{display:grid;grid-template-columns:auto 1fr;gap:8px 20px}dt{font-weight:700}table{border-collapse:collapse;width:100%;font-size:14px}th,td{border-bottom:1px solid #e4e4e7;padding:6px 8px;text-align:left;vertical-align:top}li{margin:.35rem 0}.note{color:#52525b;font-size:14px}pre{white-space:pre-wrap;background:#f4f4f5;padding:12px;border-radius:8px;font-size:13px}</style></head>
<body><p>AI-Laboratorium · etterprøvbar evolusjonsrapport</p><h1>${escapeHtml(result.experiment.name)}</h1>
<dl><dt>Run</dt><dd>${escapeHtml(result.run.id)}</dd>
<dt>Commit</dt><dd>${escapeHtml(result.run.codeCommit)}</dd>
<dt>Arena</dt><dd>${escapeHtml(result.experiment.arenaVersion)}</dd>
<dt>Startverdi</dt><dd>${escapeHtml(result.run.seed)}</dd>
<dt>Runder</dt><dd>${result.generations.length}</dd>
<dt>Dueller</dt><dd>${result.totalDuels}</dd>
<dt>Lineage</dt><dd>${result.lineageCount} kanter</dd>
<dt>Hall of fame</dt><dd>${result.hallOfFameSnapshotIds.length} snapshots</dd>
<dt>Modellkall</dt><dd>${result.usage.providerCalls} (estimat ${result.estimatedProviderCalls})</dd>
<dt>Tokens</dt><dd>${result.usage.totalTokens}</dd>
<dt>Fullført</dt><dd>${escapeHtml(result.completedAt)}</dd></dl>
<h2>Champion</h2>
<dl><dt>Resultat</dt><dd>${decision.promoted ? "Promotert" : "Ikke promotert"}</dd>
<dt>Evaluator</dt><dd>${escapeHtml(decision.evaluatorVersion)}</dd>
<dt>Vinner</dt><dd>${escapeHtml(result.winner.name)} (${escapeHtml(result.winner.agentId)})</dd>
<dt>Holdout</dt><dd>${decision.holdoutWinRate} seiersrate over ${decision.holdoutSampleCount} forseglede dueller, snittmargin ${signed(decision.holdoutAverageMargin)}</dd>
<dt>Intervall</dt><dd>${percent(decision.holdoutWinRateInterval.lower)}–${percent(decision.holdoutWinRateInterval.upper)}</dd>
<dt>Begrunnelse</dt><dd><ul>${reasons}</ul></dd></dl>
<h2>Vinnernes SOUL.md</h2>
<pre>${escapeHtml(result.winner.genome.soul)}</pre>
<h2>Generasjoner</h2>
<table><thead><tr><th>Runde</th><th>Aktive</th><th>Beste fitness</th><th>Gjennomsnitt</th><th>Overlevende</th><th>Eliminerte</th><th>Mutasjoner</th></tr></thead><tbody>${generationRows(result)}</tbody></table>
<h2>Siste mutasjoner</h2>
<table><thead><tr><th>Operator</th><th>Oppsummering</th><th>Selvrefleksjon</th><th>Endrede filer</th><th>Minneskriv</th></tr></thead><tbody>${mutationRows(result)}</tbody></table>
<h2>Proveniens</h2><ul>${providerList(result)}</ul>
<p class="note">Resultatet gjelder bare denne arenaen, denne startverdien og disse modellene. Antall dueller, mutasjoner og holdout-prøver bestemmer hvor mye resultatet kan tåle; én god kamp er aldri nok til en champion-konklusjon.</p>
</body></html>`;
}

export function createEvolutionReportJson(result: StoredEvolutionResult): string {
  return JSON.stringify(result, null, 2);
}

function asciiSafe(value: string): string {
  return value
    .normalize("NFKD")
    .replaceAll("ø", "o")
    .replaceAll("Ø", "O")
    .replace(/[^\x20-\x7E]/g, "");
}

export async function createEvolutionReportPdf(
  result: StoredEvolutionResult,
): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  let page = document.addPage([595, 842]);
  let y = 790;
  const drawLine = (text: string, size = 10, isBold = false) => {
    if (y < 55) {
      page = document.addPage([595, 842]);
      y = 790;
    }
    page.drawText(asciiSafe(text).slice(0, 95), {
      color: rgb(0.1, 0.1, 0.12),
      font: isBold ? bold : font,
      size,
      x: 48,
      y,
    });
    y -= size + 8;
  };
  drawLine("AI-Laboratorium", 10, true);
  drawLine(`Evolusjonsrapport: ${result.experiment.name}`, 20, true);
  y -= 6;
  drawLine(`Run: ${result.run.id}`);
  drawLine(`Commit: ${result.run.codeCommit}`);
  drawLine(`Arena: ${result.experiment.arenaVersion}`);
  drawLine(`Startverdi: ${result.run.seed}`);
  drawLine(`Runder: ${result.generations.length} · dueller: ${result.totalDuels}`);
  drawLine(`Lineage: ${result.lineageCount} · hall of fame: ${result.hallOfFameSnapshotIds.length}`);
  drawLine(
    `Modellkall: ${result.usage.providerCalls} · tokens: ${result.usage.totalTokens}`,
  );
  y -= 10;
  drawLine("Champion", 14, true);
  drawLine(
    `${result.championDecision.promoted ? "Promotert" : "Ikke promotert"}: ${result.winner.name}`,
  );
  drawLine(
    `Holdout: ${result.championDecision.holdoutWinRate} over ${result.championDecision.holdoutSampleCount} dueller`,
  );
  for (const reason of result.championDecision.reasons) drawLine(`  ${reason}`);
  y -= 10;
  drawLine("Generasjoner", 14, true);
  for (const generation of result.generations) {
    drawLine(
      `Runde ${generation.generation.number + 1}: aktive ${generation.activePopulationSize}, ` +
        `beste ${signed(generation.bestFitness)}, overlevende ${generation.survivorCount}, ` +
        `mutasjoner ${generation.mutationCount}`,
    );
  }
  y -= 10;
  drawLine("Siste mutasjoner", 14, true);
  for (const mutation of result.recentMutations.slice(-8)) {
    drawLine(`${mutation.mutationOperator}: ${mutation.summary}`);
  }
  document.setTitle(`Evolusjonsrapport - ${result.experiment.name}`);
  document.setSubject("Etterprovbar evolusjonsrapport fra AI-Laboratorium");
  document.setCreator("AI-Laboratorium");
  return document.save();
}
