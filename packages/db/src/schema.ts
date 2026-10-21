export const databaseSchemaVersion = 6;

export const databaseSchemaSql = `
CREATE TABLE IF NOT EXISTS schema_versions (
  version integer PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

CREATE SEQUENCE IF NOT EXISTS agent_serial_number_seq START WITH 1;

CREATE TABLE IF NOT EXISTS agents (
  id text PRIMARY KEY,
  serial_number bigint NOT NULL UNIQUE DEFAULT nextval('agent_serial_number_seq'),
  name varchar(60) NOT NULL,
  status varchar(20) NOT NULL CHECK (status IN ('active', 'baseline', 'champion', 'retired')),
  current_snapshot_id text,
  current_generation integer NOT NULL DEFAULT -1 CHECK (current_generation >= -1),
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);

ALTER TABLE agents
  ADD COLUMN IF NOT EXISTS current_generation integer NOT NULL DEFAULT -1;

CREATE TABLE IF NOT EXISTS agent_snapshots (
  id text PRIMARY KEY,
  agent_id text NOT NULL REFERENCES agents(id),
  generation integer NOT NULL CHECK (generation >= 0),
  provider_id varchar(30) NOT NULL,
  model_id varchar(200) NOT NULL,
  genome_id text NOT NULL,
  memory_id text NOT NULL,
  parent_snapshot_ids text[] NOT NULL DEFAULT '{}',
  snapshot jsonb NOT NULL,
  created_at timestamptz NOT NULL
);

UPDATE agents
SET current_generation = snapshots.generation
FROM agent_snapshots AS snapshots
WHERE agents.current_snapshot_id = snapshots.id
  AND agents.current_generation = -1;

CREATE INDEX IF NOT EXISTS agent_snapshots_agent_generation_idx
  ON agent_snapshots(agent_id, generation DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS lineage_edges (
  id text PRIMARY KEY,
  run_id text NOT NULL,
  parent_genome_ids text[] NOT NULL,
  child_genome_id text NOT NULL,
  mutation_operator varchar(40) NOT NULL,
  edge jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS lineage_edges_run_idx ON lineage_edges(run_id);

CREATE TABLE IF NOT EXISTS duel_runs (
  match_id text PRIMARY KEY,
  arena_id varchar(64) NOT NULL,
  arena_version varchar(30) NOT NULL,
  seed varchar(128) NOT NULL,
  result jsonb NOT NULL,
  completed_at timestamptz NOT NULL
);

ALTER TABLE duel_runs ADD COLUMN IF NOT EXISTS evolution_job_id text;
ALTER TABLE duel_runs ADD COLUMN IF NOT EXISTS generation_number integer;
ALTER TABLE duel_runs ADD COLUMN IF NOT EXISTS evolution_step_id text;
ALTER TABLE duel_runs ADD COLUMN IF NOT EXISTS benchmark_run_id text;

CREATE INDEX IF NOT EXISTS duel_runs_evolution_job_idx
  ON duel_runs(evolution_job_id, completed_at DESC);

CREATE INDEX IF NOT EXISTS duel_runs_benchmark_run_idx
  ON duel_runs(benchmark_run_id, completed_at ASC);

CREATE TABLE IF NOT EXISTS events (
  id text PRIMARY KEY,
  match_id text NOT NULL REFERENCES duel_runs(match_id),
  sequence integer NOT NULL CHECK (sequence >= 0),
  event_type varchar(60) NOT NULL,
  event jsonb NOT NULL,
  occurred_at timestamptz NOT NULL,
  UNIQUE(match_id, sequence)
);

CREATE TABLE IF NOT EXISTS evolution_jobs (
  id text PRIMARY KEY,
  input jsonb NOT NULL,
  kind varchar(20) NOT NULL DEFAULT 'evolution' CHECK (kind IN ('evolution', 'benchmark')),
  status varchar(20) NOT NULL CHECK (status IN ('queued', 'running', 'completed', 'failed')),
  progress jsonb,
  result jsonb,
  error text,
  lease_owner text,
  leased_at timestamptz,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);

ALTER TABLE evolution_jobs
  ADD COLUMN IF NOT EXISTS kind varchar(20) NOT NULL DEFAULT 'evolution';

CREATE INDEX IF NOT EXISTS evolution_jobs_claim_idx
  ON evolution_jobs(status, created_at);

CREATE INDEX IF NOT EXISTS evolution_jobs_kind_idx
  ON evolution_jobs(kind, created_at DESC);

CREATE TABLE IF NOT EXISTS evolution_feed_events (
  event_id text PRIMARY KEY,
  job_id text NOT NULL REFERENCES evolution_jobs(id),
  step_id varchar(200) NOT NULL,
  generation_number integer NOT NULL CHECK (generation_number >= 0),
  event jsonb NOT NULL,
  occurred_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS evolution_feed_events_job_time_idx
  ON evolution_feed_events(job_id, occurred_at DESC, event_id DESC);

CREATE TABLE IF NOT EXISTS evolution_steps (
  job_id text NOT NULL REFERENCES evolution_jobs(id),
  step_id varchar(200) NOT NULL,
  kind varchar(20) NOT NULL CHECK (kind IN ('duel', 'mutation', 'population')),
  payload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(job_id, step_id)
);

CREATE INDEX IF NOT EXISTS evolution_steps_job_kind_idx
  ON evolution_steps(job_id, kind, created_at);

CREATE TABLE IF NOT EXISTS provider_snapshots (
  run_id text NOT NULL,
  snapshot_id text NOT NULL,
  provider_id varchar(30) NOT NULL,
  model_id varchar(200) NOT NULL,
  snapshot jsonb NOT NULL,
  captured_at timestamptz NOT NULL,
  PRIMARY KEY(run_id, snapshot_id)
);

CREATE INDEX IF NOT EXISTS provider_snapshots_run_idx ON provider_snapshots(run_id);

CREATE TABLE IF NOT EXISTS arena_templates (
  id text PRIMARY KEY,
  arena_id varchar(64) NOT NULL,
  arena_version varchar(30) NOT NULL,
  title varchar(100) NOT NULL,
  source varchar(30) NOT NULL CHECK (source IN ('local-safe-designer', 'manual', 'model')),
  originating_prompt text NOT NULL,
  validation_version varchar(32) NOT NULL,
  designer_provider_id varchar(30),
  designer_model_id varchar(200),
  spec jsonb NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS arena_templates_created_idx
  ON arena_templates(created_at DESC, id);

CREATE TABLE IF NOT EXISTS benchmark_runs (
  id text PRIMARY KEY,
  arena_id varchar(64) NOT NULL,
  arena_version varchar(30) NOT NULL,
  agent_a_name varchar(60) NOT NULL,
  agent_b_name varchar(60) NOT NULL,
  seed varchar(128) NOT NULL,
  trials integer NOT NULL CHECK (trials BETWEEN 2 AND 8),
  evaluator_version varchar(32) NOT NULL,
  run jsonb NOT NULL,
  created_at timestamptz NOT NULL,
  completed_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS benchmark_runs_created_idx
  ON benchmark_runs(created_at DESC, id);

INSERT INTO schema_versions(version) VALUES (${databaseSchemaVersion})
ON CONFLICT (version) DO NOTHING;
`;
