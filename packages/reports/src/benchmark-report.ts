import type { BenchmarkAgentEvaluation, BenchmarkRun } from "@ai-lab/domain";
import {
  compareBenchmarkRunAgainstBaseline,
  type BaselineComparison,
} from "@ai-lab/evaluation";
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

function interval(evaluation: BenchmarkAgentEvaluation): string {
  return `${percent(evaluation.winRateInterval.lower)}–${percent(evaluation.winRateInterval.upper)}`;
}

function signed(value: number): string {
  return `${value > 0 ? "+" : ""}${value.toFixed(2)}`;
}

function matchWinner(run: BenchmarkRun, index: number): string {
  const match = run.matches[index];
  if (match === undefined) return "Uavgjort";
  if (match.result.winner === "draw") return "Uavgjort";
  return match.result.winner === match.agentASide ? run.agentAName : run.agentBName;
}

function matchScores(run: BenchmarkRun, index: number): string {
  const match = run.matches[index];
  if (match === undefined) return "–";
  return match.agentASide === "a"
    ? `${match.result.scores.a}–${match.result.scores.b}`
    : `${match.result.scores.b}–${match.result.scores.a}`;
}

function verdictText(comparison: BaselineComparison): string {
  if (comparison.verdict === "beats-baseline") {
    return "Utfordreren slår den scriptede baselinen: 95 %-intervallet holder seg over 50 % seiersrate.";
  }
  if (comparison.verdict === "loses-to-baseline") {
    return "Utfordreren ligger under den scriptede baselinen: 95 %-intervallet holder seg under 50 % seiersrate.";
  }
  return `Utvalget er for lite til å konkludere: intervallet krysser 50 % (${percent(comparison.challengerWinRate.lower)}–${percent(comparison.challengerWinRate.upper)}).`;
}

function baselineName(run: BenchmarkRun, comparison: BaselineComparison): string {
  return comparison.baseline === "a" ? run.agentAName : run.agentBName;
}

function challengerName(run: BenchmarkRun, comparison: BaselineComparison): string {
  return comparison.challenger === "a" ? run.agentAName : run.agentBName;
}

function baselineSection(run: BenchmarkRun): string {
  const comparison = compareBenchmarkRunAgainstBaseline(run);
  if (comparison === null) return "";
  return `<h2>Baselinesammenligning</h2>
<dl><dt>Scriptet baseline</dt><dd>${escapeHtml(baselineName(run, comparison))} (side ${comparison.baseline.toUpperCase()})</dd>
<dt>Utfordrer</dt><dd>${escapeHtml(challengerName(run, comparison))}</dd>
<dt>Seiersrate utfordrer</dt><dd>${percent(comparison.challengerWinRate.lower)}–${percent(comparison.challengerWinRate.upper)} (95 %)</dd>
<dt>Seiersrate baseline</dt><dd>${percent(comparison.baselineWinRate.lower)}–${percent(comparison.baselineWinRate.upper)} (95 %)</dd>
<dt>Uavgjort</dt><dd>${percent(comparison.drawRate)}</dd>
<dt>Dueller</dt><dd>${comparison.sampleCount}</dd>
<dt>Vurdering</dt><dd>${escapeHtml(verdictText(comparison))}</dd>
<dt>Sammenligner</dt><dd>${escapeHtml(comparison.version)}</dd></dl>
<p class="note">Nullhypotesen er en 50 % seiersrate mellom like sterke motstandere. En scriptet baseline er en deterministisk kontroll og ikke en modell; konklusjonen gjelder bare denne arenan og disse startskildene.</p>`;
}

function providerRows(run: BenchmarkRun): string {
  const seen = new Map<string, string>();
  for (const match of run.matches) {
    for (const snapshot of match.result.providerSnapshots) {
      seen.set(
        `${snapshot.providerId}:${snapshot.modelId}`,
        `${escapeHtml(snapshot.providerId)} · ${escapeHtml(snapshot.modelId)} (${escapeHtml(snapshot.freeClassification)}, ${escapeHtml(snapshot.endpointFamily)})`,
      );
    }
  }
  const rows = [...seen.values()];
  if (rows.length === 0) return "<li>Ingen provider-snapshots lagret.</li>";
  return rows.map((row) => `<li>${row}</li>`).join("");
}

export function createBenchmarkReportHtml(run: BenchmarkRun): string {
  const rows = run.matches
    .map(
      (match, index) =>
        `<tr><td>${index + 1}</td><td>${escapeHtml(match.result.seed)}</td><td>${match.agentASide.toUpperCase()}</td><td>${escapeHtml(matchScores(run, index))}</td><td>${escapeHtml(matchWinner(run, index))}</td><td>${escapeHtml(match.result.replayFingerprint)}</td></tr>`,
    )
    .join("");
  const agentRow = (evaluation: BenchmarkAgentEvaluation, name: string) =>
    `<tr><th>${escapeHtml(name)}</th><td>${evaluation.wins}</td><td>${evaluation.losses}</td><td>${evaluation.draws}</td><td>${percent(evaluation.winRate)} (${interval(evaluation)})</td><td>${signed(evaluation.averageMargin)}</td><td>${evaluation.averageScore.toFixed(2)}</td><td>${evaluation.sideCounts.a}/${evaluation.sideCounts.b}</td></tr>`;
  return `<!doctype html>
<html lang="nb"><head><meta charset="utf-8"><title>Benchmark – ${escapeHtml(run.arena.title)}</title>
<style>body{font:16px/1.55 system-ui;max-width:860px;margin:40px auto;padding:0 24px;color:#18181b}h1{font-size:32px}h2{font-size:20px;margin-top:32px}dl{display:grid;grid-template-columns:auto 1fr;gap:8px 20px}dt{font-weight:700}table{border-collapse:collapse;width:100%;font-size:14px}th,td{border-bottom:1px solid #e4e4e7;padding:6px 8px;text-align:left}li{margin:.35rem 0}.note{color:#52525b;font-size:14px}</style></head>
<body><p>AI-Laboratorium · etterprøvbar benchmarkrapport</p><h1>${escapeHtml(run.arena.title)}</h1>
<dl><dt>Arena</dt><dd>${escapeHtml(run.arena.title)} (v${escapeHtml(run.arena.version)})</dd>
<dt>Agenter</dt><dd>${escapeHtml(run.agentAName)} mot ${escapeHtml(run.agentBName)}</dd>
<dt>Dueller</dt><dd>${run.trials}</dd>
<dt>Startverdi</dt><dd>${escapeHtml(run.seed)}</dd>
<dt>Sidebalanse</dt><dd>A: ${run.evaluation.sideBalance.a}, B: ${run.evaluation.sideBalance.b}</dd>
<dt>Evaluator</dt><dd>${escapeHtml(run.evaluatorVersion)}</dd>
<dt>Fullført</dt><dd>${escapeHtml(run.completedAt)}</dd>
<dt>Run-ID</dt><dd>${escapeHtml(run.id)}</dd>
<dt>Providerkall</dt><dd>${run.usage.providerCalls ?? 0}</dd>
<dt>Tokens</dt><dd>${run.usage.totalTokens ?? 0}</dd></dl>
<h2>Resultat</h2>
<table><thead><tr><th>Agent</th><th>Seire</th><th>Tap</th><th>Uavgjort</th><th>Seiersrate (95 %)</th><th>Snittmargin</th><th>Snittpoeng</th><th>Sider A/B</th></tr></thead>
<tbody>${agentRow(run.evaluation.agentA, run.agentAName)}${agentRow(run.evaluation.agentB, run.agentBName)}</tbody></table>
${baselineSection(run)}
<h2>Duellene</h2>
<table><thead><tr><th>#</th><th>Startverdi</th><th>Agent A side</th><th>Poeng</th><th>Vinner</th><th>Replay</th></tr></thead><tbody>${rows}</tbody></table>
<h2>Proveniens</h2><ul>${providerRows(run)}</ul>
<p class="note">Resultatet gjelder kun denne arenaen, disse startverdiene og disse modellene. Et utvalg på ${run.trials} dueller gir et bredt 95 %-intervall; en enkelt kamp er ikke nok til å konkludere.</p>
</body></html>`;
}

export function createBenchmarkReportJson(run: BenchmarkRun): string {
  return JSON.stringify(run, null, 2);
}

function asciiSafe(value: string): string {
  return value
    .normalize("NFKD")
    .replaceAll("ø", "o")
    .replaceAll("Ø", "O")
    .replace(/[^\x20-\x7E]/g, "");
}

export async function createBenchmarkReportPdf(run: BenchmarkRun): Promise<Uint8Array> {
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
  drawLine(`Benchmark: ${run.arena.title}`, 20, true);
  y -= 6;
  drawLine(`Agenter: ${run.agentAName} mot ${run.agentBName}`);
  drawLine(`Dueller: ${run.trials} (sidebalanse ${run.evaluation.sideBalance.a}/${run.evaluation.sideBalance.b})`);
  drawLine(`Startverdi: ${run.seed}`);
  drawLine(`Evaluator: ${run.evaluatorVersion}`);
  drawLine(`Run: ${run.id}`);
  y -= 10;
  drawLine("Resultat", 14, true);
  for (const evaluation of [run.evaluation.agentA, run.evaluation.agentB]) {
    const name = evaluation.agent === "a" ? run.agentAName : run.agentBName;
    drawLine(
      `${name}: ${evaluation.wins} seire, ${evaluation.losses} tap, ${evaluation.draws} uavgjort, ` +
        `seiersrate ${percent(evaluation.winRate)} (${interval(evaluation)}), ` +
        `snittmargin ${signed(evaluation.averageMargin)}`,
    );
  }
  y -= 10;
  const comparison = compareBenchmarkRunAgainstBaseline(run);
  if (comparison !== null) {
    drawLine("Baselinesammenligning", 14, true);
    drawLine(
      `Scriptet baseline: ${baselineName(run, comparison)} (side ${comparison.baseline.toUpperCase()})`,
    );
    drawLine(
      `Utfordrer: ${challengerName(run, comparison)} – seiersrate ` +
        `${percent(comparison.challengerWinRate.lower)}–${percent(comparison.challengerWinRate.upper)}`,
    );
    drawLine(
      `Baseline seiersrate: ${percent(comparison.baselineWinRate.lower)}–` +
        `${percent(comparison.baselineWinRate.upper)} – uavgjort ${percent(comparison.drawRate)}`,
    );
    drawLine(`Vurdering: ${verdictText(comparison)}`);
    drawLine(`Nullhypotese: 50 % seiersrate · sammenligner ${comparison.version}`);
    y -= 10;
  }
  drawLine("Duellene", 14, true);
  run.matches.forEach((match, index) => {
    drawLine(
      `${index + 1}. ${match.result.seed} · A=${match.agentASide.toUpperCase()} · ` +
        `${matchScores(run, index)} · ${matchWinner(run, index)}`,
    );
  });
  y -= 10;
  drawLine(
    `Providerkall: ${run.usage.providerCalls ?? 0} · tokens: ${run.usage.totalTokens ?? 0}`,
  );
  document.setTitle(`Benchmark - ${run.arena.title}`);
  document.setSubject("Etterprovbar benchmarkrapport fra AI-Laboratorium");
  document.setCreator("AI-Laboratorium");
  return document.save();
}
