/**
 * Technical panel · cambios 5, componente 9 (decision 103): completion, duration, follow-ups, answers sent to
 * review and AI usage and cost, per audit and in total. Metrics are the deterministic `technicalMetrics` of
 * packages/shared; no individual data leaves this service (only counts).
 */
import {
  DEFAULT_LLM_PRICING,
  FOLLOW_UP_REASONS,
  needsReview,
  technicalMetrics,
  type CampaignStatus,
  type FollowUpReason,
  type LlmCallKind,
  type LlmPricing,
  type Question,
  type ResultAnswer,
  type TechInterview,
  type TechnicalPanelDto,
  type TechUsage,
} from '@smartaudit/shared';
import type { AppContext } from '../context';
import { AuditEntity, Campaign, getSettings, Interview, LlmUsageRecord, Organization } from '../models';

/** Audits shown: the most recent ones with interviews or AI calls. */
const MAX_CAMPAIGNS = 200;

interface StoredInterview {
  campaignId: unknown;
  state: string;
  startedAt: Date | null;
  completedAt: Date | null;
  answers: (ResultAnswer & { questionCode: string })[];
  messages: { kind?: string; reason?: string | null }[];
}

const toTech = (i: StoredInterview, types: Map<string, Question['type']>): TechInterview => ({
  completed: i.state === 'completed',
  startedAt: i.startedAt ? new Date(i.startedAt) : null,
  completedAt: i.completedAt ? new Date(i.completedAt) : null,
  answers: i.answers.map((a) => ({ status: a.status, type: types.get(a.questionCode) ?? 'single', reviewed: a.status === 'pending_review' && !needsReview(a) })),
  followUps: i.messages
    .filter((m) => m.kind === 'clarification')
    .map((m) => (FOLLOW_UP_REASONS.includes(m.reason as FollowUpReason) ? (m.reason as FollowUpReason) : null)),
});

export async function technicalPanel(ctx: AppContext): Promise<TechnicalPanelDto> {
  const settings = await getSettings();
  const p = (settings.toObject() as { llmPricing?: Partial<LlmPricing> }).llmPricing ?? {};
  const pricing: LlmPricing = {
    inputPerMillion: p.inputPerMillion ?? DEFAULT_LLM_PRICING.inputPerMillion,
    outputPerMillion: p.outputPerMillion ?? DEFAULT_LLM_PRICING.outputPerMillion,
    currency: p.currency ?? DEFAULT_LLM_PRICING.currency,
  };

  const [withInterviews, withUsage] = await Promise.all([Interview.distinct('campaignId'), LlmUsageRecord.distinct('campaignId')]);
  const ids = [...new Set([...withInterviews, ...withUsage].filter(Boolean).map(String))];
  const campaigns = await Campaign.find({ _id: { $in: ids }, module: 'M1' }, { reference: 1, organizationId: 1, auditEntityId: 1, status: 1, sampleSize: 1, 'questionnaireSnapshot.questions': 1, createdAt: 1 })
    .sort({ createdAt: -1 })
    .limit(MAX_CAMPAIGNS)
    .lean();
  const campaignIds = campaigns.map((c) => c._id);
  const [interviews, usage, orgs, entities] = await Promise.all([
    Interview.find({ campaignId: { $in: campaignIds } }, { campaignId: 1, state: 1, startedAt: 1, completedAt: 1, 'answers.questionCode': 1, 'answers.status': 1, 'answers.optionCodes': 1, 'answers.review': 1, 'messages.kind': 1, 'messages.reason': 1 }).lean(),
    LlmUsageRecord.find({}, { campaignId: 1, kind: 1, inputTokens: 1, outputTokens: 1, ok: 1 }).lean(),
    Organization.find({ _id: { $in: campaigns.map((c) => c.organizationId) } }, { name: 1 }).lean(),
    AuditEntity.find({ _id: { $in: campaigns.map((c) => c.auditEntityId) } }, { name: 1 }).lean(),
  ]);
  const orgName = new Map(orgs.map((o) => [String(o._id), o.name]));
  const entityName = new Map(entities.map((e) => [String(e._id), e.name]));
  const toUsage = (u: (typeof usage)[number]): TechUsage => ({ kind: u.kind as LlmCallKind, inputTokens: u.inputTokens ?? 0, outputTokens: u.outputTokens ?? 0, ok: u.ok });

  const allTech: TechInterview[] = [];
  const rows = campaigns.map((c) => {
    const types = new Map(((c.questionnaireSnapshot?.questions ?? []) as Question[]).map((q) => [q.code, q.type]));
    const tech = (interviews as unknown as StoredInterview[]).filter((i) => String(i.campaignId) === String(c._id)).map((i) => toTech(i, types));
    allTech.push(...tech);
    return {
      id: String(c._id),
      reference: c.reference ?? null,
      organizationName: orgName.get(String(c.organizationId)) ?? '',
      auditEntityName: entityName.get(String(c.auditEntityId)) ?? null,
      status: c.status as CampaignStatus,
      metrics: technicalMetrics({ invited: c.sampleSize, interviews: tech, usage: usage.filter((u) => String(u.campaignId) === String(c._id)).map(toUsage), pricing }),
    };
  });
  return {
    total: technicalMetrics({ invited: campaigns.reduce((n, c) => n + c.sampleSize, 0), interviews: allTech, usage: usage.map(toUsage), pricing }),
    campaigns: rows,
    pricing,
    provider: ctx.llm.name,
    estimatedTokens: ctx.llm.name === 'mock',
  };
}
