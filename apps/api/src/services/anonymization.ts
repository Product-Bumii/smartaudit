/**
 * Anonymization of open comments (P10, P14, P15) · cambios 5, componente 5 (decision 101).
 * - Rules first (packages/shared), then the AI over the rules result, then `resolveAnonymization` checks the AI
 *   output and applies the rules again. If the AI fails or its output does not pass the guard, the rules result
 *   is kept (method `rules`).
 * - It runs in the background when an interview is completed, and the auditor can run it for the pending ones
 *   (or all again). A version corrected by the auditor (`edited`) is never overwritten.
 */
import { anonymizeByRules, resolveAnonymization, type AnonymizationMethod, type Language, type Question } from '@smartaudit/shared';
import type { AppContext } from '../context';
import { metered } from '../lib/llm-usage';
import { Interview, type CampaignDoc } from '../models';

interface StoredComment {
  questionCode: string;
  status: string;
  freeText?: string | null;
  anonymized?: { text: string; method: AnonymizationMethod } | null;
}

const openCodes = (c: CampaignDoc) => new Set(((c.questionnaireSnapshot?.questions ?? []) as Question[]).filter((q) => q.type === 'free_text').map((q) => q.code));

/** An open answer with text: the ones that are anonymized. */
export const isComment = (a: StoredComment, open: ReadonlySet<string>): boolean => open.has(a.questionCode) && a.status === 'classified' && !!(a.freeText ?? '').trim();

/** Text used by the synthesis and the exports: the stored anonymized version, or the rules result meanwhile. */
export const commentForReport = (a: StoredComment): string => a.anonymized?.text ?? anonymizeByRules((a.freeText ?? '').trim()).text;

async function anonymizeOne(ctx: AppContext, campaignId: unknown, text: string, language: Language) {
  const rules = anonymizeByRules(text.trim()).text;
  try {
    const ai = await metered(ctx, campaignId, 'anonymize', () => ctx.llm.anonymizeComment(rules, language));
    const resolved = resolveAnonymization(text, ai.text);
    if (resolved.method === 'rules') ctx.logger.info({ campaignId: String(campaignId) }, 'anonymization by the AI replaced by the rules (guard)');
    return { ...resolved, model: resolved.method === 'ai' ? ai.model : null, promptVersion: resolved.method === 'ai' ? ai.promptVersion : null };
  } catch (err) {
    ctx.logger.warn({ err: (err as Error).message }, 'anonymization by the AI failed, rules used');
    return { text: rules, method: 'rules' as const, model: null, promptVersion: null };
  }
}

export interface AnonymizeCounts {
  processed: number;
  byMethod: Record<'rules' | 'ai', number>;
}

/** Anonymizes the comments of one completed interview (the pending ones, or all except the auditor's edits). */
export async function anonymizeInterviewComments(ctx: AppContext, c: CampaignDoc, interviewId: string, opts: { all?: boolean } = {}): Promise<AnonymizeCounts> {
  const counts: AnonymizeCounts = { processed: 0, byMethod: { rules: 0, ai: 0 } };
  const interview = await Interview.findOne({ _id: interviewId, campaignId: c._id, state: 'completed' }, { answers: 1, language: 1 }).lean();
  if (!interview) return counts;
  const open = openCodes(c);
  for (const a of interview.answers as unknown as StoredComment[]) {
    if (!isComment(a, open)) continue;
    if (a.anonymized && (!opts.all || a.anonymized.method === 'edited')) continue;
    const result = await anonymizeOne(ctx, c._id, a.freeText!, interview.language as Language);
    await Interview.updateOne(
      { _id: interview._id, 'answers.questionCode': a.questionCode },
      { $set: { 'answers.$.anonymized': { text: result.text, method: result.method, model: result.model, promptVersion: result.promptVersion, at: ctx.now(), editedBy: null } } },
    );
    counts.processed++;
    counts.byMethod[result.method]++;
  }
  return counts;
}

/** Comments of the completed interviews still without an anonymized version. */
export async function pendingAnonymization(c: CampaignDoc): Promise<number> {
  const open = openCodes(c);
  const interviews = await Interview.find({ campaignId: c._id, state: 'completed' }, { answers: 1 }).lean();
  return interviews.reduce((n, i) => n + (i.answers as unknown as StoredComment[]).filter((a) => isComment(a, open) && !a.anonymized).length, 0);
}

/** The auditor runs it for the whole audit: a few interviews at a time. */
export async function anonymizeCampaignComments(ctx: AppContext, c: CampaignDoc, opts: { all?: boolean } = {}): Promise<AnonymizeCounts> {
  const ids = (await Interview.find({ campaignId: c._id, state: 'completed' }, { _id: 1 }).lean()).map((i) => String(i._id));
  const total: AnonymizeCounts = { processed: 0, byMethod: { rules: 0, ai: 0 } };
  const queue = [...ids];
  const worker = async () => {
    for (let id = queue.shift(); id; id = queue.shift()) {
      const r = await anonymizeInterviewComments(ctx, c, id, opts);
      total.processed += r.processed;
      total.byMethod.rules += r.byMethod.rules;
      total.byMethod.ai += r.byMethod.ai;
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  return total;
}
