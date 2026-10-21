import { createHmac, timingSafeEqual } from "node:crypto";

import { stableStringify } from "@ai-lab/arena";
import {
  BenchmarkRunSchema,
  DuelResultSchema,
  type BenchmarkRun,
  type DuelResult,
} from "@ai-lab/domain";
import { StoredEvolutionResultSchema, type StoredEvolutionResult } from "@ai-lab/evolution";

import { ApiInputError, ApiUnauthorizedError, ApiUnavailableError } from "./http";

const TOKEN_VERSION = "v1";
const TOKEN_TTL_SECONDS = 15 * 60;
const developmentSecret = "ai-laboratorium-kun-for-lokal-utvikling-2026";

/** Rapporter kan skrives for én duell, en benchmark-serie eller et evolusjonsløp. */
export type ReportSubject = BenchmarkRun | DuelResult | StoredEvolutionResult;

type TokenOptions = { nowMs?: number; secret?: string };

function signingSecret(explicit: string | undefined): string {
  const secret = explicit ?? process.env.REPORT_SIGNING_SECRET?.trim();
  if (secret !== undefined && secret.length >= 32) return secret;
  if (process.env.NODE_ENV !== "production") return developmentSecret;
  throw new ApiUnavailableError(
    "Rapporteksport krever REPORT_SIGNING_SECRET med minst 32 tegn",
  );
}

export function isReportSigningConfigured(): boolean {
  const secret = process.env.REPORT_SIGNING_SECRET?.trim();
  return process.env.NODE_ENV !== "production" || (secret !== undefined && secret.length >= 32);
}

function parseSubject(subject: ReportSubject): ReportSubject {
  const duel = DuelResultSchema.safeParse(subject);
  if (duel.success) return duel.data;
  const benchmark = BenchmarkRunSchema.safeParse(subject);
  if (benchmark.success) return benchmark.data;
  const evolution = StoredEvolutionResultSchema.safeParse(subject);
  if (evolution.success) return evolution.data as StoredEvolutionResult;
  throw new ApiInputError(
    "Rapportemnet er verken en gyldig duell, benchmark eller evolusjonsrapport",
  );
}

function payload(subject: ReportSubject, expiresAt: number): string {
  return `${TOKEN_VERSION}.${expiresAt}.${stableStringify(subject)}`;
}

function signature(value: string, secret: string): string {
  return createHmac("sha256", secret).update(value).digest("base64url");
}

export function createReportToken(subjectInput: ReportSubject, options: TokenOptions = {}): string {
  const subject = parseSubject(subjectInput);
  const expiresAt = Math.floor((options.nowMs ?? Date.now()) / 1_000) + TOKEN_TTL_SECONDS;
  const prefix = `${TOKEN_VERSION}.${expiresAt}`;
  return `${prefix}.${signature(payload(subject, expiresAt), signingSecret(options.secret))}`;
}

export function verifyReportToken(
  subjectInput: ReportSubject,
  token: string,
  options: TokenOptions = {},
): void {
  const subject = parseSubject(subjectInput);
  const match = /^(v1)\.(\d{10})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (match === null) throw new ApiUnauthorizedError("Rapportbeviset er ugyldig");

  const expiresAt = Number(match[2]);
  const now = Math.floor((options.nowMs ?? Date.now()) / 1_000);
  if (!Number.isSafeInteger(expiresAt) || expiresAt < now) {
    throw new ApiUnauthorizedError("Rapportbeviset har utløpt");
  }

  const expected = signature(payload(subject, expiresAt), signingSecret(options.secret));
  const supplied = match[3] ?? "";
  const suppliedBuffer = Buffer.from(supplied);
  const expectedBuffer = Buffer.from(expected);
  if (
    suppliedBuffer.byteLength !== expectedBuffer.byteLength ||
    !timingSafeEqual(suppliedBuffer, expectedBuffer)
  ) {
    throw new ApiUnauthorizedError("Rapportbeviset samsvarer ikke med resultatet");
  }
}
