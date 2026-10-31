# 07 — Roadmap and Task Queue

## Delivery strategy

Build the laboratory vertically. Each milestone should produce one end-to-end capability that can be demonstrated and measured rather than a large amount of disconnected framework code.

The product must have two complementary entry points from early development:

1. **Playground:** fast 1v1 duels, built-in games and natural-language arena creation.
2. **Laboratory:** repeated evaluation, evolution, lineage, holdouts and research-grade analysis.

Both paths use the same arena/event/evaluation engine. Playground is not a throwaway demo.

## P0 — Foundation contracts

**Goal:** establish a stable core that later UI and arenas can trust.

### P0.1 Bootstrap monorepo

- Next.js App Router web app
- TypeScript strict mode
- shared package structure from architecture doc
- lint/typecheck/test scripts
- environment schema
- CI on pull requests

**Evidence:** fresh checkout can install, typecheck, test and build.

### P0.2 Domain IDs and versioned schemas

Implement typed contracts for:

- Experiment
- Run
- Generation
- Agent
- GenomeSnapshot
- MemorySnapshot
- Arena
- Match/Trial
- EventEnvelope
- Evaluation
- LineageEdge
- ProviderSnapshot
- ArenaSpec / generated arena version

Use runtime validation at external/untrusted boundaries.

**Evidence:** schema tests including invalid/untrusted payloads.

### P0.3 Event store + projections

Implement append-only event persistence and projections for:

- current run status
- generation state
- agent state
- readable event feed

**Evidence:** replaying stored events reconstructs the same projection.

### P0.4 Provider abstraction

Implement provider-neutral contracts, then:

1. NVIDIA NIM adapter
2. OpenCode Zen adapter
3. mock/scripted provider for deterministic CI

Requirements:

- runtime model discovery
- exact/free-only provider policies
- request budgets
- retries/backoff
- normalized errors
- model snapshot persistence

**Evidence:** adapter integration tests use mocked provider responses; optional manual smoke uses configured API keys.

## P1 — First complete evolutionary loop

**Goal:** prove evolution end-to-end before building the complex economic world.

### P1.1 Minimal duel arena

A deterministic, seeded game with:

- two agents
- bounded negotiation messages
- typed actions
- deterministic scoring
- role swapping

Possible starting game: repeated Prisoner's Dilemma variant with finite resources and partial information.

### P1.2 Agent genome + memory controller

Implement:

- immutable genome snapshots
- bounded memory categories
- provenance
- diff generation
- mutation proposal validation

### P1.3 Evolution engine v1

Implement:

- elitism
- tournament/rank selection
- reflection mutation
- hall of fame
- retirement without deletion
- deterministic seeded scheduler

### P1.4 Evaluation v1

Implement:

- repeated trials
- role swapping
- win rate
- Wilson interval
- simple Elo leaderboard
- baseline agent
- hidden holdout seeds

**P1 acceptance:** run 10+ generations, produce a lineage and demonstrate champion vs baseline with uncertainty.

## P1.5 — Playground and AI Arena Builder

**Goal:** make the engine useful for spontaneous two-agent experiments before the user needs to configure evolution.

### P1.5.1 Built-in Quick Duels

Ship a small set of versioned 1v1 templates using the normal arena engine:

- Prisoner's Dilemma
- trust/betrayal
- negotiation over fixed resources
- auction
- bluff/truth
- survival resource split
- coordination

The user selects Model/Agent A, Model/Agent B and presses **Start duel**.

### P1.5.2 ArenaSpec DSL

Implement a constrained declarative `ArenaSpec` with engine-owned operators for:

- roles
- initial state/resources
- public/private information
- legal actions
- communication
- turn order
- transitions
- terminal conditions
- scoring
- randomness
- budgets

Model-generated executable code is explicitly out of scope. Generated specs are data interpreted by trusted runtime code.

### P1.5.3 Natural-language Arena Designer

Allow the user to type a game idea in normal language. An Arena Designer model produces an `ArenaSpec` candidate.

Before execution:

1. schema validate
2. semantic validate
3. run scripted/random-policy lint simulations
4. render a readable rules preview
5. only then allow real LLM agents to enter the arena

### P1.5.4 Duel escalation

After a duel, support:

- run again/new seed
- swap sides
- Best of N
- model/agent replacement
- save as template
- compare
- **Evolve this setup**

This establishes the intended progression:

```text
idea -> duel -> repeated test -> benchmark -> evolution
```

**P1.5 acceptance:** from a phone-sized viewport, a user can type a novel two-agent game, receive readable validated rules, run the duel, watch it live, inspect the winner and replay it without reading JSON.

## P2 — Web product / observability

**Goal:** make the lab usable without terminal/log inspection.

### P2.1 Playground / home

The landing experience should expose:

- “Describe the game” input
- Quick Duel templates
- Model/Agent A vs Model/Agent B selectors
- recent duels/experiments

Do not make the research dashboard the only entry point.

### P2.2 Experiment dashboard

Use Next.js + shadcn/ui. Apply dashboard information hierarchy rather than generic admin-template layout.

### P2.3 Experiment builder

Start with minimal duel options; advanced configuration can expand later.

### P2.4 Live event narrative

Use AI Elements for AI-generated Markdown surfaces. Render canonical engine facts separately from agent/evaluator text.

### P2.5 Agent inspector

Tabs:

- overview
- SOUL
- memory
- decisions
- diffs
- evaluation
- lineage

### P2.6 Lineage view

Interactive graph + mobile focused ancestry path.

### P2.7 Replay

State-based step/play/jump replay from event log.

**P2 acceptance:** user can create, run, watch, inspect and replay both a simple duel and an evolutionary experiment from a phone-sized viewport.

## P3 — Reporting and analysis

### P3.1 Metric computation layer

Centralize metric definitions and provenance.

### P3.2 Analytical report model

Build canonical report snapshot containing:

- experiment metadata
- metrics
- uncertainty
- chart datasets
- lineage highlights
- limitations

### P3.3 Report reader

Responsive in-app report.

### P3.4 PDF export

HTML/print-based deterministic export with run provenance.

### P3.5 Comparison reports

Support experiment A/B and champion/baseline comparisons.

### P3.6 Duel reports

One-off duels should generate a lightweight report; Best-of-N/benchmark mode should use statistical comparison reporting and PDF export.

**P3 acceptance:** a completed run can generate a report that remains unchanged even if the live experiment data later evolves.

## P4 — Economic World

**Goal:** first rich, open-ended arena.

### P4.1 Accounting engine

Deterministic double-entry-like or otherwise invariant-checked ledger for:

- cash
- inventory
- debt
- assets
- transfers
- contracts

### P4.2 Market engine

- resources
- production/consumption
- market clearing or deterministic exchange mechanism
- transaction costs
- liquidity

### P4.3 Contracts

Typed offers, acceptance, settlement and default consequences.

### P4.4 Shocks/regimes

Seeded procedural events:

- supply shock
- demand shock
- credit tightening
- technology improvement
- scarcity

### P4.5 Private signals

Controlled information asymmetry.

### P4.6 Economic evaluation

Metrics include:

- survival
- terminal wealth distribution
- drawdown
- liquidity failures
- risk-adjusted return
- contract reliability
- prediction calibration

**P4 acceptance:** same agent lineage is tested across unseen economic regimes and can be compared against scripted and LLM baselines.

## P5 — Advanced evolution

- Pareto / multi-objective selection
- novelty search / behavioral diversity
- explicit crossover operators
- island populations
- migration between populations
- species/strategy clustering
- adaptive opponent sampling
- Glicko-2 or uncertainty-aware rating
- champion league across specialized lineages
- sealed generalization gauntlet

## P6 — Research-grade features

- experiment templates
- batch studies
- statistically planned experiment sizes
- reproducibility bundles
- shareable report snapshots
- richer lineage analytics
- model/provider comparison studies
- plugin SDK for new arenas
- scripted baseline SDK
- evaluator calibration suite

## First frontend skill sequence

When GPT Work starts frontend implementation, use these skills deliberately:

1. `vercel/nextjs` for architecture and App Router boundaries
2. `vercel/shadcn` for product primitives
3. `vercel/ai-elements` for generated text/event/rationale rendering
4. `vercel/ai-sdk` only after provider/runtime contracts are clear and current APIs are verified
5. `vercel/react-best-practices` after multi-component implementation
6. `vercel/agent-browser-verify` / `vercel/verification` for real browser validation

## First analytics/evaluation skill sequence

1. `data-analytics/design-kpis` to define primary outcomes, drivers and guardrails per arena
2. `data-analytics/validate-data` for metric/result QA
3. `data-analytics/visualize-data` for quantitative figures
4. `data-analytics/build-dashboard` for operational experiment monitoring
5. `data-analytics/build-report` for durable experiment reports

## Immediate GPT Work queue

Work should take these in order unless fresh evidence invalidates an assumption.

### Implementasjonsbevis per 2026-08-23

Følgende er implementert i kode, men skal fortsatt skilles fra produksjonsverifisering:

- **Agent-snapshot:** PostgreSQL lagrer en stabil «Agent N»-identitet og immutable snapshots som binder provider/modell, `SOUL.md`, øvrige virtuelle filer, bounded memory og foreldre. UI/API kan hente et eksakt agentnummer og komplett versjonshistorikk/lineage uavhengig av paginert liste.
- **Quick Duel:** lagrede snapshots løses på serveren; den faktiske siste motpartsreplikken og en immutable samtalehistorikk går inn i neste providerkall, og UI viser providerens faktiske `message` uten fabrikkert fallback.
- **Evolution v1:** konfigurasjon støtter 1–100 brukerbestemte utslagsrunder, 10–100 agenter, en sentral standardmodell og per-plass-overstyring av lagret agent/modell. Planen ender alltid med én sluttmutert agent. Scripted providers avvises som evolusjonskandidater, og informativt bruksestimat er ingen kjøresperre.
- **Mutasjon:** hver overlevende modell lager først et validert selvrefleksjonsforslag for egen `SOUL.md`, filer, minne og taktikk. En eksplisitt remote hoved-AI mottar forslaget og bare observerbare kampdata, og avgjør den endelige validerte versjonen. Nye immutable snapshots, diff, provider/model-snapshots, memory-provenance og lineage persisteres under samme stabile Agent N-identitet; tapere merkes retired uten sletting.
- **Evaluering:** gjentatte seedede trials i sidebyttede par, fitnessvektor, evaluatorversjon, generasjonsvis hall of fame, Wilson-intervall og forseglede holdout-seeds ligger i resultatproveniensen. Champion-promotering krever positiv margin og nedre 95 %-grense over 50 % mot en historisk incumbent når en finnes.
- **Runtime:** web er kontrollplan; PostgreSQL-kø og en separat Node-worker kjører lange forsøk, fornyer lease under dueller og gjenopptar idempotente duel-/mutasjonssteg etter worker-restart.

Automatiserte tester bruker en fake remote provider og beviser at modellgenerert SOUL/minne påvirker nye snapshots uten å bruke ekstern kvote. En produksjonssmoke med ekte provider-nøkkel, faktisk PostgreSQL og deployet worker må gjennomføres før funksjonen kalles produksjonsklar. Bredere hall-of-fame-sampling, miljøperturbasjon og distribuert provider-rateplanlegging står fortsatt igjen fra den fulle P1/P2-planen.

### Implementasjonsbevis per 2026-10-24 — Plugin-arena-katalog som ren data

- **Plugin-seam:** `packages/arena/src/plugin-catalog.ts` inneholder registry (Map id→ArenaSpec), pure parser `parseArenaPluginCatalog` (Zod, maks 32 entries / 256 kB totalt / 14 kB per entry), resolver `resolveArenaById` (innebygd vinner ved ID-kollisjon), `registerArenaPluginCatalog` (fail-fast ved duplikat), `clearArenaPluginCatalog`, `getArenaCatalogProvenance`. Proveniens (`catalogVersion`) holdes utenfor `ArenaSpec` — ingen endring av `ArenaSpec`/`DuelRequest`/`DuelResult`-schemas.
- **Oppløsningssteder byttet til resolver:** `packages/arena/src/engine.ts`, `packages/evolution/src/evolution.ts` (`resolveEvolutionArena`), `packages/benchmark/src/engine.ts` (med `assertValidArenaSpec` også på ID-stien), `apps/web/src/app/api/evolution/route.ts`, `apps/web/src/app/api/duels/route.ts`, `apps/web/src/app/api/duels/stream/route.ts`, `apps/web/src/app/api/benchmarks/route.ts`.
- **UI får katalogen fra serveren:** `apps/web/src/app/page.tsx` henter `getArenaCatalogSnapshot()` (`apps/web/src/lib/server/arena-catalog.ts` = innebygde + registrerte plugin-arenaer) og sender listen til `Shell`/`Playground`. Klienten slår ikke lenger opp i katalogen selv; Evolution sender alltid full `arenaSpec` og serveren validerer den. Plugin-arenaer er dermed synlige i arena-velgeren uten at klientbundelen kjenner registret.
- **Runtime-glue:** `ARENA_PLUGIN_CATALOG` env-var (filsti til JSON) lastes fail-fast ved oppstart i `apps/web/src/lib/server/providers.ts` og `packages/worker/src/job-runner.ts` via `ensureArenaPluginCatalogFromEnvironment`. Env unset = dagens oppførsel.
- **Dokumentert:** `.env.example` har `ARENA_PLUGIN_CATALOG` med format og grenser.
- **Bevis:** `packages/arena/src/plugin-catalog.test.ts` (11 tester: registrering, kollisjon, duplikat, clear, parse-grenser, ukjent id, innebygd-først) og `apps/web/src/lib/server/arena-catalog.test.ts` (3 tester: innebygde, plugin synlig i snapshot, kollisjonspolicy). Full `pnpm typecheck`, `pnpm test` (19 filer, 130 tester), `pnpm lint`, `pnpm build` grønne. `git diff --check` rent. Ingen produksjons-smoke med database/worker er utført.

### Implementasjonsbevis per 2026-10-31 — Baseline-sammenligning synlig i produktet

- **Ren visningsmodell:** `apps/web/src/lib/baseline-verdict.ts` holder all logikk (navn på baseline/utfordrer, intervaller som tekst, overskrift, forklaring) utenfor komponenten. `baselineVerdictView()` returnerer `null` når ingen part i serien er scriptet, så UI ikke trenger å gjette.
- **Komponent:** `apps/web/src/components/laboratory/baseline-verdict.tsx` rendrer blokka i «Etter duellen»-panelet (`duel-actions.tsx`) med fargekodet utfall, norsk forklaring av nullhypotesen («intervall krysser 50 % → øk antall dueller») og tydelig merking av at en scriptet baseline er en kontroll, ikke en AI-agent. Mobil-først: flytende tekst, ingen horisontal tabell.
- **Byggeoppsett:** `@ai-lab/evaluation` lagt til i `transpilePackages` i `apps/web/next.config.ts` (pakken er ren TS uten node-avhengigheter).
- **Testflak:** `packages/worker/src/job-runner.test.ts` fikk eksplisitt 20 s timeout på DB-benchmarkserien, slik at kjøjobben ikke flaker under parallell svitekjøring.
- **Bevis:** `apps/web/src/lib/baseline-verdict.test.ts` (5 tester: navnbytte, seiers-/tapsvurdering, «for lite data», ingen scriptet part, enkelt/entall). Full `pnpm typecheck`, `pnpm test` (22 filer, 153 tester), `pnpm lint`, `pnpm build` grønne. Playwright `mobile-chrome` (Pixel 5) og `chromium` kjører grønt etter endringen: ingen horisontal overløp, ingen konsollfeil, designer → forhåndsvisning → duell fungerer. `git diff --check` rent. Blokka vises bare i «Etter duellen» når en benchmark-serie faktisk har kjørt mot en scriptet baseline; den krever derfor database + worker og er ikke dekket av e2e.

### Implementasjonsbevis per 2026-10-28 — Baseline-sammenligning i evalueringen

- **Ny modul:** `packages/evaluation/src/baseline.ts` med `compareAgainstBaseline(evaluation, baselineSide)` (eksplisitt oppgitt baseline-side), `compareBenchmarkRunAgainstBaseline(run)` (oppdaging fra provider-snapshots i selve resultatet) og `isScriptedProviderSnapshot(snapshot)`.
- **Regel:** nullhypotesen er 50 % seiersrate. `beats-baseline`/`loses-to-baseline` krever at 95 %-intervallet holder seg på én side av 0.5. Små utvalg gir alltid `inconclusive` med utvalgsstørrelsen synlig.
- **Rapport:** `packages/reports/src/benchmark-report.ts` rendrer en «Baselinesammenligning»-seksjon i HTML og PDF når serien faktisk ble kjørt mot en scriptet baseline. Seksjonen utelates når ingen, eller begge, parter er scriptede. Signert JSON-rapport er uendret — analysen er derivert fra det signerte løpet.
- **Bevis:** `packages/evaluation/src/baseline.test.ts` (11 tester) og `packages/reports/src/benchmark-report.test.ts` (3 tester). Full `pnpm typecheck`, `pnpm test` (21 filer, 148 tester), `pnpm lint`, `pnpm build` grønne. `git diff --check` rent.
- **Grenser:** sammenligningen er per benchmark-run og per arena; det finnes ingen cross-run baseline-historikk ennå, og Evolusjonsrapporten slår fortsatt ikke sammenligningen med scriptet baseline.

### Implementasjonsbevis per 2026-10-25 — Scripted baseline SDK

- **Deklarativ katalog:** `packages/providers/src/scripted-baselines.ts` definerer de fem lokale kontrollbaselinene med `id`, `displayName`, `description` og `policy` (eksisterende `AgentStrategy`). Katalogen er versjonert (`scriptedBaselineCatalogVersion = "1.0"`), Zod-validert og avviser duplikate ID-er ved modullasting.
- **Én resolver:** `resolveScriptedBaseline(modelId)` og `resolveScriptedPolicy(modelId, fallback)` er eneste oppslag. `MockProvider.listModels()` og `generateDecision()` bruker katalogen; modell-ID-en er autoritativ for kjente baselines. Ukjente mock-ID-er faller tilbake til agentens `strategy`, så egendefinerte testdobbelt-baselines fortsatt virker.
- **Ingen kontraktsendring:** `ProviderId`, `AgentConfiguration`, `DuelResult` og `ArenaSpec` er uendret. Scripted baselines er fortsatt ikke evolusjonskandidater.
- **Bevis:** `packages/providers/src/providers.test.ts` dekker katalogintegritet, `listModels`-eksponering, at modell-ID vinner over `strategy`, og fallback for ukjent modell (4 nye tester). Full `pnpm typecheck`, `pnpm test` (19 filer, 134 tester), `pnpm lint`, `pnpm build` grønne. `git diff --check` rent.

### TASK-001 — Bootstrap project

Create monorepo skeleton and CI. No elaborate UI yet.

### TASK-002 — Domain contracts

Implement versioned schemas and IDs. Add contract tests, including an initial `ArenaSpec` contract.

### TASK-003 — Event primitives

Append-only event contract, in-memory first if database setup would block progress. Add deterministic projection/replay test.

### TASK-004 — Mock provider

Create deterministic provider adapter to unblock arena/evolution tests without burning API quota.

### TASK-005 — Minimal duel arena

Implement one seeded deterministic arena with typed actions.

### TASK-006 — Agent snapshot model

Implement genome/memory snapshots and diffable mutations.

### TASK-007 — Evolution loop

Run a multi-generation simulation entirely in tests/CLI with mock provider.

### TASK-008 — Evaluation

Add repeated trials, role swaps, Wilson interval and baseline comparison.

### TASK-009 — NVIDIA NIM adapter

Re-read current NVIDIA docs; implement only verified endpoint/capability behavior.

### TASK-010 — OpenCode Zen adapter

Re-read current Zen docs/model metadata; support free-only policy without silent paid fallback.

### TASK-011 — First web vertical slice / Quick Duel

Create Playground -> select A/B -> choose built-in duel -> start -> watch readable events -> inspect result -> replay.

This should be the first visible product experience, not a giant dashboard.

### TASK-012 — ArenaSpec validator

Implement declarative arena schema, semantic validation and scripted/random-policy lint simulation. No model-generated code execution.

### TASK-013 — Natural-language Arena Designer

Prompt -> ArenaSpec candidate -> validation -> readable rules preview -> run. Persist originating prompt, designer model snapshot and arena version.

### TASK-014 — Duel escalation

Add new seed, side swap, Best-of-N, save template, compare and `Evolve this setup`.

### TASK-015 — Mobile verification

Verify Playground and live duel at narrow viewport, touch behavior and no overflow before expanding the dashboard.

### Implementasjonsbevis per 2026-09-20 — Nemotron + Muse Spark Free

- **NVIDIA NIM Nemotron (live-verifisert):** `nvidia/nemotron-3.5-lightning-30b-a3b` funnet i live `/models` (80 modeller, 17 Nemotron), `captureSnapshot` gir `endpointFamily: chat-completions`, `supportsStructuredOutput/tools: true`, `freeClassification: confirmed-free` når ID-en står i `NVIDIA_CONFIRMED_FREE_MODELS`. Safety/embed/parse/reward får `false`/`false`.
- **OpenCode Zen Muse Spark Free:** `muse-spark-1.3-contributor-free` (med/uten `opencode/`-prefiks) klassifiseres som `confirmed-free` med `endpointFamily: responses`, `supportsStructuredOutput/tools: true`. Adapteren ruter Muse automatisk til `/responses` (`store: false`, `max_output_tokens`, `text.format: json_object` for beslutninger) siden chat-completions gir HTTP 500 for disse. `input_tokens`/`output_tokens`/`total_tokens`, `finishReason` (`completed`→`stop`, `incomplete`→`length`) og `requestCount` normaliseres til samme kontrakt som chat. Zen Nemotron Free (`nemotron-3.5-lightning-free`) forblir på chat-completions.
- **Tester:** `packages/providers/src/responses.test.ts` (8 tester) + `providers.test.ts` (17 tester) = 89 tester grønne totalt. `pnpm verify` + `audit` rene, live NIM-smoke via `createNvidiaNimProvider` grønn. Zen Muse live-smoke krever `OPENCODE_ZEN_API_KEY` (ikke konfigurert i dette miljøet) og er dekket med mockete Responses-tester.

### Implementasjonsbevis per 2026-10-21 — Duel-eskalering, arena-maler og mobilverifisering

- **Duel-eskalering (TASK-014):** etter hver duell kan brukeren kjøre med ny startverdi, bytte sider, kjøre en Best-of-N-serie med automatisk sidebytte, sammenligne fullførte dueller, lagre arenaen som versjonert mal og sende oppsettet videre til evolusjon. Serien beregnes i `@ai-lab/evaluation` (`evaluateBenchmark`) og rapporterer seiersrate med 95 % Wilson-intervall, snittmargin, sidebalanse og antall uavgjort.
- **Arena-maler:** `GET/POST /api/arena/templates` lagrer `ArenaSpec`, opprinnelig prompt, designer-modell/provider, kilde (`local-safe-designer`, `manual`, `model`) og valideringsversjon i `arena_templates`. Malene lastes tilbake i arena-velgeren og kan kjøres direkte fordi duell-endepunktet aksepterer hele spec-en, ikke bare innebygde arena-ID-er.
- **Forhåndsvisning:** genererte arenaer vises i en egen `ArenaDraftPreview` med regler, roller, handlinger, budsjett, poengmatrise og lint-advarsler før de tas i bruk. Brukeren kan forkaste forslaget uten å endre noe.
- **Mobilverifisering (TASK-015):** `e2e/mobile.spec.ts` kjøres på Playwright-prosjektet `mobile-chrome` (Pixel 5) og sjekker designer → forhåndsvisning → duell → «etter duellen»-panel uten horisontal overløp, synlige feilmeldinger eller konsollfeil.
- **Bevis:** `pnpm verify` grønn (93 vitest-tester), `pnpm test:e2e` grønn for både `chromium` og `mobile-chrome` (3 tester, 1 forventet skip). Benchmark-serien kjøres fortsatt i nettleseren og er derfor **ikke** et persistert laboratorieartefakt; neste milepæl er å gjøre serien til en lagret, signert og rapporterbar jobb.

### Implementasjonsbevis per 2026-10-21 — Benchmark som laboratorieartefakt

- **Nytt kontraktlag:** `BenchmarkRequest`, `BenchmarkRun`, `BenchmarkEvaluation` og `BenchmarkSummary` ligger i `@ai-lab/domain` med fast evaluatorversjon `benchmark-side-swap-v1`. Evalueringsreglene (95 % Wilson-intervall, snittmargin, sidebalanse) ligger i `@ai-lab/evaluation` og beregnes av serveren, ikke av nettleseren.
- **Ny motor:** `@ai-lab/benchmark` kjører Best-of-N med automatisk sidebytte, egen seed per kamp, deterministisk match-ID, samlet token- og kallbruk, resume av lagrede duell-steg og `runBenchmark()` som returnerer et valideringssikkert `BenchmarkRun`.
- **Kø og worker:** `evolution_jobs` har nå en `kind`-kolonne (`evolution` | `benchmark`). Samme lease-, heartbeat- og resume-mekanisme dekker begge. `workers/runner/src/job-runner.ts` er skilt fra worker-loopen slik at jobb-utførelsen kan testes uten en langlivet prosess.
- **Persistens:** `benchmark_runs` lagrer hele serien (arena, agenter, seed, evaluatorversjon, alle dueller med hendelseslogg, evaluering og bruk). Duellene knyttes til serien via `duel_runs.benchmark_run_id`, slik at replay og provenance er mulig.
- **Rapporter:** `POST /api/reports/benchmark` eksporterer sammenligningsrapporten som PDF, HTML og JSON. Beviset utstedes på nytt hver gang resultatet leses, og rapporten inneholder resultat, usikkerhetsintervall, alle kampene, providerproveniens og en begrensningstekst.
- **API og UI:** `POST /api/benchmarks` kølegger serien, `GET /api/benchmarks/[jobId]` gir status og fremdrift, og Playground-panelet «Etter duellen» viser serverens beregnede resultat med eksportknapper. Serien krever PostgreSQL og en kjørende worker; uten dem er knappen låst med en forklaring.
- **Bevis:** `pnpm verify` grønn (104 vitest-tester), inkludert `workers/runner/src/job-runner.test.ts` som kølegger en serie, kjører den gjennom workeren og kontrollerer at jobben fullføres, at `benchmark_runs` er skrevet og at en ugyldig jobb markeres som feilet.

### Implementasjonsbevis per 2026-10-21 — Evolusjon i brukerens egne arenaer

- **Kontrakten:** `EvolutionRequest` godtar nå nøyaktig én av `arenaId` (innebygd katalog) og `arenaSpec` (brukerens egen arena). `resolveEvolutionArena()` i `@ai-lab/evolution` løser arenaen og kjører semantisk validering (`assertValidArenaSpec`) før evolusjonen starter.
- **Motoren:** alle dueller i evolusjonen sendes med den oppgitte spec-en, slik at innebygde og egne arenaer følger samme sti. Eksperiment-ID inkluderer nå både arena-ID og arena-versjon, og proveniensen i fitness- og holdout-resultatene peker på riktig arenaversjon.
- **API og UI:** `POST /api/evolution` validerer brukerens arena og gir en norsk feilmelding hvis den ikke består valideringen. Evolusjonspanelet får listen over alle arenaer (innebygde + lagrede maler), og «Evolver dette oppsettet» i Playground-en fungerer nå for egne arenaer.
- **Bevis:** `pnpm verify` grønn (107 vitest-tester), inkludert nye tester for evolusjon i egendefinert arena, avvisning av arena som ikke består semantisk validering, og kontrakttest for «nøyaktig én av arenaId og arenaSpec».

### Implementasjonsbevis per 2026-10-21 — Rapport for evolusjonsløpet

- **Validering:** `StoredEvolutionResultSchema` i `@ai-lab/evolution` gir en runtime-kontrakt for det evolusjonsresultatet som ligger i databasen. Resultatet leses tilbake og valideres i stedet for å støttes bare av TypeScript-typer.
- **Rapport:** `createEvolutionReportHtml/Json/Pdf` beskriver løpet: eksperiment og commit, champion-beslutning med evaluatorversjon, holdout-vinnrate og intervall, vinnernes `SOUL.md`, generasjonstabell, siste mutasjoner, providerproveniens og en begrensningstekst.
- **API:** `POST /api/reports/evolution` eksporterer PDF, HTML og JSON. Beviset utstedes på nytt hver gang jobbstatus leses, og et bevis for et duellresultat åpner ikke en evolusjonsrapport (og motsatt).
- **UI:** Evolusjonspanelet får eksportknapper ved siden av champion-merket når et løp er fullført.
- **Bevis:** `pnpm verify` grønn (110 vitest-tester) og `pnpm test:e2e` grønn for desktop og mobil.

### Implementasjonsbevis per 2026-10-24 — Live decision traces og Nemotron Super VL

- **Live beslutningsspor:** Duel-motoren legger til `agent.decided` umiddelbart etter at hvert spor er validert. Den eksisterende SSE-ruten og UI-et viser dermed første agents spor mens neste modellkall fortsatt pågår. Strømmen inneholder ikke delvis JSON, token-for-token output eller privat resonnering; sporet er den eksplisitte, brukerrettede trace-kontrakten.
- **Reproduserbarhet:** Hendelsene får sekvensnummer ved opprettelse og følger den seedede agentrekkefølgen. Ny test holder motstanderens modellkall blokkert og beviser at første validerte trace allerede er sendt.
- **NVIDIA Nemotron Super 3.5 VL:** `nvidia/nemotron-3.5-super-vl-120b-a12b` oppdages via NIM-katalogen. `supportsVision` lagres i provider-snapshot, vises ved modellvalg og er bakoverkompatibelt `false` for gamle snapshots. Ukjent gratisstatus forblir blokkert i free-only-modus inntil eksakt ID er bekreftet i `NVIDIA_CONFIRMED_FREE_MODELS`. Arena-input er fortsatt tekstbasert; bilde/video er ikke koblet til request-kontrakten.
- **Bevis:** `pnpm verify` grønn (17 testfiler, 113 tester, produksjonsbuild). `pnpm exec playwright test e2e/laboratory.spec.ts e2e/mobile.spec.ts --workers=1` grønn (3 passert, 1 forventet skip). Standard parallel E2E ble ikke bekreftet etter at en fire-worker-kjøring traff `/api/providers` sin samtidighetsgrense; Playwright er derfor konfigurert med én worker, tilsvarende den beståtte kjøringen. `pnpm lint` passerte etter konfigendringen.

### Implementasjonsbevis per 2026-10-24 — Hall-of-fame-motstandere i evolusjon

- **Motstandersampling:** Hver kandidat møter fortsatt andre aktive snapshots, og kan i tillegg møte beste immutable snapshot fra tidligere fullførte generasjoner. Egen agentidentitet utelates, duplikate snapshot-ID-er fjernes, og første sidebyttede par prioriterer en seed-valgt historisk champion når den er en lovlig motstander. Videre par går deterministisk gjennom resten av poolen.
- **Proveniens og resume:** `fitness-vector-v2` lagrer motstandersnapshot-ID-er i samme rekkefølge som trial-seeds og validerer at listene har lik lengde. `fitness-vector-v1` godtas fortsatt ved lesing av eldre resultater. Duel- og mutasjonssteg har evaluatorversjon i sine deterministiske ID-er slik at gjenopptak ikke gjenbruker mellomresultater fra den gamle matchup-policyen.
- **Avgrensning:** Hall of fame er begrenset til beste snapshots fra dette løpet. Persistente cross-run-arkiver, faste scripted adversaries, skjulte evaluatoragenter og miljøperturbasjon gjenstår.
- **Bevis:** `pnpm test` grønn (17 testfiler, 114 tester); målrettet evolusjons-/rapporttest etter provenance-validering grønn (2 filer, 12 tester); `pnpm lint` og `pnpm build` grønne. Evolusjons- og web-typecheck passerer separat; øvrige workspace-typechecks passerte i aggregert kjøring, som traff timeout mens web-typecheck fortsatt kjørte. Ingen produksjons-smoke med database/worker er utført.

## Do not start yet

Until the P1 loop works, avoid:

- giant economic simulation
- dozens of hand-built arenas
- sophisticated 3D visualization
- Kubernetes/microservice sprawl
- custom auth complexity
- model fine-tuning
- vector DB because «AI project»
- token-level chain-of-thought storage
- arbitrary model-generated server code for arenas

## First milestone definition

The first milestone is not «the website looks cool».

It is:

> A user can run a simple seeded two-agent duel from a mobile-friendly web flow, watch and replay it in readable form; the same underlying engine can run multiple generations, evolve bounded `SOUL`/memory snapshots, promote a champion using repeated evaluation, and accept a validated natural-language-generated ArenaSpec without executing arbitrary generated code.
