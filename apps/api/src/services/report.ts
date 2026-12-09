/**
 * Synthesis of section 7.3 · cambios 5, componente 6 (decision 102).
 * - The AI writes it from the calculated tables (packages/shared) and the anonymized comments only: never
 *   demographics, never individual answers. Each generation is a new report version that keeps the tables it
 *   was written from (and their hash), the AI original, the model and the prompt version.
 * - «Pendiente de contraste» until the auditor approves it. The auditor edits it (every version is kept) and
 *   approves it. Figures in the text that are not in the tables are flagged (`figureIssues`).
 * - If the tables change afterwards (a late review), the synthesis is outdated and cannot be approved.
 * - Nothing changes once the audit is `informe_generado`.
 */
import { createHash } from 'node:crypto';
import { allowedFigures, figureIssues, synthesisQuestions, tablesKey, type ReportDto, type ReportStateDto, type CampaignStatus, type SynthesisQuestion } from '@smartaudit/shared';
import type { AppContext } from '../context';
import { conflict, unprocessable } from '../lib/errors';
import { metered } from '../lib/llm-usage';
import { Report, User, type CampaignDoc } from '../models';
import { pendingAnonymization } from './anonymization';
import { campaignResults, questionsOf, reportComments } from './results';

const hash = (s: string) => createHash('sha256').update(s).digest('hex');

interface ReportRecord {
  _id: unknown;
  version: number;
  tables: { completed: number; questions: SynthesisQuestion[]; comments?: { code: string; count: number }[] } | null;
  tablesHash: string | null;
  commentsUsed: number;
  aiSynthesis: string | null;
  model: string | null;
  promptVersion: string | null;
  createdAt: Date;
  editedSyntheses: { text: string; by: unknown; at: Date }[];
  approvedBy: unknown;
  approvedAt: Date | null;
}

async function currentTables(c: CampaignDoc) {
  const results = await campaignResults(c);
  return { results, tables: synthesisQuestions(results, questionsOf(c)), hash: hash(tablesKey(results)) };
}

const latest = async (c: CampaignDoc) => (await Report.findOne({ campaignId: c._id }).sort({ version: -1 }).lean()) as unknown as ReportRecord | null;
const textOf = (r: ReportRecord) => r.editedSyntheses.at(-1)?.text ?? r.aiSynthesis ?? '';

/** Internal users who edited or approved (shown by email to the auditor and superadmins). */
async function userNames(ctx: AppContext, ids: unknown[]): Promise<Map<string, string>> {
  const users = await User.find({ _id: { $in: ids.filter(Boolean) } }, { emailEncrypted: 1 }).lean();
  return new Map(users.map((u) => [String(u._id), ctx.crypto.decrypt(u.emailEncrypted)]));
}

export async function reportState(ctx: AppContext, c: CampaignDoc): Promise<ReportStateDto> {
  const [r, current, all, pendingAnon] = await Promise.all([
    latest(c),
    currentTables(c),
    Report.find({ campaignId: c._id }, { version: 1, createdAt: 1, approvedAt: 1 }).sort({ version: -1 }).lean(),
    pendingAnonymization(c),
  ]);
  let report: ReportDto | null = null;
  if (r) {
    const names = await userNames(ctx, [r.approvedBy, ...r.editedSyntheses.map((e) => e.by)]);
    const text = textOf(r);
    report = {
      version: r.version,
      generatedAt: new Date(r.createdAt).toISOString(),
      model: r.model,
      promptVersion: r.promptVersion,
      text,
      versions: [
        { kind: 'ai', text: r.aiSynthesis ?? '', at: new Date(r.createdAt).toISOString(), by: null },
        ...r.editedSyntheses.map((e) => ({ kind: 'edit' as const, text: e.text, at: new Date(e.at).toISOString(), by: names.get(String(e.by)) ?? null })),
      ],
      status: r.approvedAt ? 'approved' : 'pending_contrast',
      approvedAt: r.approvedAt ? new Date(r.approvedAt).toISOString() : null,
      approvedBy: r.approvedBy ? (names.get(String(r.approvedBy)) ?? null) : null,
      outdated: r.tablesHash !== current.hash,
      figureIssues: figureIssues(
        text,
        allowedFigures(r.tables?.completed ?? 0, r.tables?.questions ?? [], [r.commentsUsed, ...(r.tables?.comments ?? []).map((x) => x.count)]),
      ),
      comments: r.commentsUsed,
    };
  }
  const status = c.status as CampaignStatus;
  return {
    report,
    history: all.map((x) => ({ version: x.version, generatedAt: new Date((x as { createdAt: Date }).createdAt).toISOString(), approved: !!x.approvedAt })),
    blockedBy: status === 'informe_generado' ? 'REPORT_ALREADY_GENERATED' : current.results.completed === 0 ? 'NO_COMPLETED_INTERVIEWS' : current.results.pendingReview > 0 ? 'PENDING_REVIEW' : null,
    pendingReview: current.results.pendingReview,
    pendingAnonymization: pendingAnon,
    campaignStatus: status,
  };
}

const assertOpen = (c: CampaignDoc) => {
  if (c.status === 'informe_generado') throw conflict('REPORT_ALREADY_GENERATED');
};

/** A new synthesis by the AI (new report version). Requires completed interviews and no answers pending review. */
export async function generateSynthesis(ctx: AppContext, c: CampaignDoc, by: string): Promise<number> {
  assertOpen(c);
  const { results, tables, hash: tablesHash } = await currentTables(c);
  if (results.completed === 0) throw conflict('NO_COMPLETED_INTERVIEWS');
  if (results.pendingReview > 0) throw conflict('PENDING_REVIEW', { pendingReview: results.pendingReview });
  const comments = (await reportComments(c)).filter((q) => q.texts.length);
  const m1 = c.m1Config!;
  const input = {
    context: { norm: m1.norm, auditType: m1.auditType, excellence: m1.excellence, wellbeing: m1.wellbeing ?? false, completed: results.completed },
    tables,
    comments,
  };
  let out: Awaited<ReturnType<AppContext['llm']['summarize']>>;
  try {
    out = await metered(ctx, c._id, 'summarize', () => ctx.llm.summarize(input));
  } catch (err) {
    ctx.logger.warn({ err: (err as Error).message }, 'synthesis failed');
    throw unprocessable('SYNTHESIS_FAILED');
  }
  if (!out.text?.trim()) throw unprocessable('SYNTHESIS_FAILED');
  const last = await latest(c);
  const version = (last?.version ?? 0) + 1;
  await Report.create({
    campaignId: c._id,
    organizationId: c.organizationId,
    module: 'M1',
    version,
    tables: { completed: results.completed, questions: tables, comments: comments.map((q) => ({ code: q.code, count: q.texts.length })) },
    tablesHash,
    commentsUsed: comments.reduce((n, q) => n + q.texts.length, 0),
    aiSynthesis: out.text.trim(),
    model: out.model,
    promptVersion: out.promptVersion,
    generatedBy: by,
  });
  return version;
}

/** The auditor saves a version of the text; an approved synthesis goes back to «pendiente de contraste». */
export async function saveSynthesis(c: CampaignDoc, text: string, by: string, now: Date): Promise<number> {
  assertOpen(c);
  const r = await latest(c);
  if (!r) throw conflict('NO_SYNTHESIS');
  if (text === textOf(r)) return r.version;
  await Report.updateOne({ _id: r._id }, { $push: { editedSyntheses: { text, by, at: now } }, $set: { approvedBy: null, approvedAt: null } });
  return r.version;
}

/** Approval: only of a synthesis written from the current tables. */
export async function approveSynthesis(c: CampaignDoc, by: string, now: Date): Promise<number> {
  assertOpen(c);
  const r = await latest(c);
  if (!r) throw conflict('NO_SYNTHESIS');
  const current = await currentTables(c);
  if (current.results.pendingReview > 0) throw conflict('PENDING_REVIEW', { pendingReview: current.results.pendingReview });
  if (r.tablesHash !== current.hash) throw conflict('SYNTHESIS_OUTDATED');
  await Report.updateOne({ _id: r._id }, { $set: { approvedBy: by, approvedAt: now } });
  return r.version;
}
