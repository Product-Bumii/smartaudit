export * from './core';
export * from './configuration';
export * from './campaign';

import { AuditEntity, AuditLog, MagicLinkToken, MailTemplateRevision, Organization, Settings, User } from './core';
import { Questionnaire, SamplingTable } from './configuration';
import { Campaign, Interview, LlmUsageRecord, ParticipantContact, Report, Respondent } from './campaign';

export const ALL_MODELS = [
  AuditEntity,
  Organization,
  User,
  MagicLinkToken,
  SamplingTable,
  Questionnaire,
  Campaign,
  ParticipantContact,
  Respondent,
  Interview,
  Report,
  LlmUsageRecord,
  AuditLog,
  Settings,
  MailTemplateRevision,
];

/** Creates collections and indexes (used by migrations, seed and tests). */
export async function syncAllIndexes(): Promise<void> {
  for (const m of ALL_MODELS) {
    await m.createCollection().catch(() => undefined);
    await m.syncIndexes();
  }
}
