/**
 * Technical panel · Cambios 5, componente 9 (decision 103): how the interviews and the AI behave, per audit and
 * in total, against the acceptance criteria of Phases 3 and 4 (completed/started ≥ 80 %, median duration
 * ≤ 10 minutes, answers sent to review ≤ 10 %). Deterministic; the cost is an estimate from the tokens recorded.
 */
import type { AnswerStatus, QuestionType } from './enums';
import { FOLLOW_UP_REASONS, type FollowUpReason } from './interview';
import { percentOf } from './results';

/** What each AI call was for (recorded in `llmUsage`, never with content). */
export const LLM_CALL_KINDS = ['phrase', 'classify', 'follow_up', 'anonymize', 'summarize'] as const;
export type LlmCallKind = (typeof LLM_CALL_KINDS)[number];

export interface LlmPricing {
  /** Price per million input tokens. */
  inputPerMillion: number;
  /** Price per million output tokens (thinking included). */
  outputPerMillion: number;
  currency: string;
}
/** Google Gemini 2.5 Flash list price (paid tier, USD). Editable in Configuración → Ajustes. */
export const DEFAULT_LLM_PRICING: LlmPricing = { inputPerMillion: 0.3, outputPerMillion: 2.5, currency: 'USD' };

/** Acceptance criteria (section 6). */
export const TECHNICAL_TARGETS = { completionRate: 80, medianMinutes: 10, reviewRate: 10 } as const;

export interface TechInterview {
  completed: boolean;
  startedAt: Date | null;
  completedAt: Date | null;
  answers: readonly { status: AnswerStatus; type: QuestionType; reviewed: boolean }[];
  /** One entry per follow-up asked (the reason, or `null` for those asked before it was recorded). */
  followUps: readonly (FollowUpReason | null)[];
}

export interface TechUsage {
  kind: LlmCallKind;
  inputTokens: number;
  outputTokens: number;
  ok: boolean;
}

export interface TechnicalMetrics {
  invited: number;
  started: number;
  completed: number;
  /** Completed / started, in %. */
  completionRate: number | null;
  medianMinutes: number | null;
  closedAnswers: number;
  sentToReview: number;
  /** Sent to review / closed answers of the completed interviews, in %. */
  reviewRate: number | null;
  pendingReview: number;
  followUps: { total: number; perInterview: number | null; byReason: Record<FollowUpReason | 'unknown', number> };
  llm: {
    calls: number;
    failed: number;
    inputTokens: number;
    outputTokens: number;
    byKind: Record<LlmCallKind, number>;
    cost: number;
    costPerCompleted: number | null;
    currency: string;
  };
  /** `true` meets the target, `false` does not, `null` without data. */
  criteria: { completionRate: boolean | null; medianMinutes: boolean | null; reviewRate: boolean | null };
}

export function median(values: readonly number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

const round = (v: number, decimals: number) => Math.round(v * 10 ** decimals) / 10 ** decimals;

export const estimateCost = (inputTokens: number, outputTokens: number, p: LlmPricing): number =>
  round((inputTokens * p.inputPerMillion + outputTokens * p.outputPerMillion) / 1_000_000, 4);

const meets = (value: number | null, ok: (v: number) => boolean): boolean | null => (value === null ? null : ok(value));

export function technicalMetrics(input: {
  invited: number;
  interviews: readonly TechInterview[];
  usage: readonly TechUsage[];
  pricing: LlmPricing;
}): TechnicalMetrics {
  const { interviews, usage, pricing } = input;
  const started = interviews.filter((i) => i.startedAt).length;
  const done = interviews.filter((i) => i.completed);
  const minutes = done.filter((i) => i.startedAt && i.completedAt).map((i) => (i.completedAt!.getTime() - i.startedAt!.getTime()) / 60_000);
  const medianRaw = median(minutes);
  const medianMinutes = medianRaw === null ? null : round(medianRaw, 1);

  const closed = done.flatMap((i) => i.answers.filter((a) => a.type !== 'free_text'));
  const toReview = closed.filter((a) => a.status === 'pending_review');
  const reviewRate = percentOf(toReview.length, closed.length);
  const completionRate = percentOf(done.length, started);

  const byReason = Object.fromEntries([...FOLLOW_UP_REASONS, 'unknown'].map((r) => [r, 0])) as TechnicalMetrics['followUps']['byReason'];
  for (const r of interviews.flatMap((i) => i.followUps)) byReason[r ?? 'unknown']++;
  const totalFollowUps = interviews.reduce((n, i) => n + i.followUps.length, 0);

  const byKind = Object.fromEntries(LLM_CALL_KINDS.map((k) => [k, 0])) as Record<LlmCallKind, number>;
  let inputTokens = 0;
  let outputTokens = 0;
  for (const u of usage) {
    byKind[u.kind]++;
    inputTokens += u.inputTokens;
    outputTokens += u.outputTokens;
  }
  const cost = estimateCost(inputTokens, outputTokens, pricing);

  return {
    invited: input.invited,
    started,
    completed: done.length,
    completionRate,
    medianMinutes,
    closedAnswers: closed.length,
    sentToReview: toReview.length,
    reviewRate,
    pendingReview: toReview.filter((a) => !a.reviewed).length,
    followUps: { total: totalFollowUps, perInterview: started ? round(totalFollowUps / started, 2) : null, byReason },
    llm: {
      calls: usage.length,
      failed: usage.filter((u) => !u.ok).length,
      inputTokens,
      outputTokens,
      byKind,
      cost,
      costPerCompleted: done.length ? round(cost / done.length, 4) : null,
      currency: pricing.currency,
    },
    criteria: {
      completionRate: meets(completionRate, (v) => v >= TECHNICAL_TARGETS.completionRate),
      medianMinutes: meets(medianMinutes, (v) => v <= TECHNICAL_TARGETS.medianMinutes),
      reviewRate: meets(reviewRate, (v) => v <= TECHNICAL_TARGETS.reviewRate),
    },
  };
}
