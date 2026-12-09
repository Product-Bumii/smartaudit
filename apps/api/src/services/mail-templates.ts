/**
 * Email texts editable from Configuración → Correos (superadmins, decision 106). The text in use lives in
 * `settings.mailTemplates[key][lang]` (read by every sender); each change leaves a revision in
 * `mailTemplateRevisions`. The checks are in @smartaudit/mail (`validateTemplate`).
 */
import {
  DEFAULT_TEMPLATES,
  EDITABLE_TEMPLATES,
  isEditableTemplate,
  normalizeTemplate,
  renderTemplate,
  SAMPLE_VARIABLES,
  TEMPLATE_VARIABLES,
  validateTemplate,
  type EditableTemplate,
  type TemplateOverrides,
  type TemplateText,
} from '@smartaudit/mail';
import {
  AVAILABLE_LANGUAGES,
  isAvailableLanguage,
  type AvailableLanguage,
  type MailTemplateDto,
  type MailTemplatePreviewDto,
  type MailTemplateRevisionDto,
} from '@smartaudit/shared';
import type { AppContext } from '../context';
import { notFound, unprocessable } from '../lib/errors';
import { getSettings, MailTemplateRevision, Settings, User } from '../models';

export interface TemplateRef {
  key: EditableTemplate;
  lang: AvailableLanguage;
}

/** Only the emails people receive, in the languages offered (catalan stays hidden, CLAUDE.md 5.7). */
export function templateRef(key: string, lang: string): TemplateRef {
  if (!isEditableTemplate(key) || !isAvailableLanguage(lang)) throw notFound();
  return { key, lang };
}

const overridesOf = async () => ((await getSettings()).mailTemplates ?? {}) as TemplateOverrides;

async function emails(ctx: AppContext, ids: unknown[]): Promise<Map<string, string>> {
  const users = await User.find({ _id: { $in: ids.filter(Boolean) } }, { emailEncrypted: 1 }).lean();
  return new Map(users.map((u) => [String(u._id), ctx.crypto.decrypt(u.emailEncrypted)]));
}

export async function listTemplates(ctx: AppContext): Promise<MailTemplateDto[]> {
  const overrides = await overridesOf();
  const latest = await MailTemplateRevision.aggregate<{ _id: { key: string; lang: string }; version: number; at: Date; by: unknown }>([
    { $sort: { version: -1 } },
    { $group: { _id: { key: '$key', lang: '$lang' }, version: { $first: '$version' }, at: { $first: '$createdAt' }, by: { $first: '$createdBy' } } },
  ]);
  const names = await emails(ctx, latest.map((r) => r.by));
  const items: MailTemplateDto[] = [];
  for (const key of EDITABLE_TEMPLATES) {
    for (const lang of AVAILABLE_LANGUAGES) {
      const custom = overrides[key]?.[lang];
      const rev = latest.find((r) => r._id.key === key && r._id.lang === lang);
      items.push({
        key,
        lang,
        template: custom ?? DEFAULT_TEMPLATES[key][lang],
        original: DEFAULT_TEMPLATES[key][lang],
        customized: Boolean(custom),
        variables: { allowed: [...TEMPLATE_VARIABLES[key].allowed], required: [...TEMPLATE_VARIABLES[key].required] },
        version: rev?.version ?? 0,
        updatedAt: rev ? new Date(rev.at).toISOString() : null,
        updatedBy: rev ? (names.get(String(rev.by)) ?? null) : null,
      });
    }
  }
  return items;
}

export async function templateHistory(ctx: AppContext, ref: TemplateRef): Promise<MailTemplateRevisionDto[]> {
  const revs = await MailTemplateRevision.find({ key: ref.key, lang: ref.lang }).sort({ version: -1 }).limit(50).lean();
  const names = await emails(ctx, revs.map((r) => r.createdBy));
  return revs.map((r) => ({
    version: r.version,
    template: (r.template as TemplateText | null) ?? null,
    at: new Date(r.createdAt).toISOString(),
    by: names.get(String(r.createdBy)) ?? null,
  }));
}

/** Rendered with example values; the link points to the sign-in page. */
export function renderSample(ctx: AppContext, ref: TemplateRef, template: TemplateText) {
  const t = normalizeTemplate(template);
  const rendered = renderTemplate(ref.key, ref.lang, { ...SAMPLE_VARIABLES[ref.lang], url: `${ctx.config.appUrl}/login` }, { [ref.key]: { [ref.lang]: t } });
  return { template: t, rendered, issues: validateTemplate(ref.key, t) };
}

export function previewTemplate(ctx: AppContext, ref: TemplateRef, template: TemplateText): MailTemplatePreviewDto {
  const { rendered, issues } = renderSample(ctx, ref, template);
  return { subject: rendered.subject, html: rendered.html, issues };
}

const nextVersion = async (ref: TemplateRef) =>
  ((await MailTemplateRevision.findOne({ key: ref.key, lang: ref.lang }).sort({ version: -1 }).select({ version: 1 }).lean())?.version ?? 0) + 1;

/** Saves a text (422 INVALID_TEMPLATE with the issues if it does not pass the checks). Returns the new version. */
export async function saveTemplate(ref: TemplateRef, template: TemplateText, by: string): Promise<number> {
  const t = normalizeTemplate(template);
  const issues = validateTemplate(ref.key, t);
  if (issues.length) throw unprocessable('INVALID_TEMPLATE', { issues });
  const version = await nextVersion(ref);
  await getSettings();
  await Settings.updateOne({ key: 'global' }, { $set: { [`mailTemplates.${ref.key}.${ref.lang}`]: t, updatedBy: by } });
  await MailTemplateRevision.create({ key: ref.key, lang: ref.lang, version, template: t, createdBy: by });
  return version;
}

/** Back to the original text of the platform (also leaves a revision). */
export async function restoreTemplate(ref: TemplateRef, by: string): Promise<number> {
  const version = await nextVersion(ref);
  await getSettings();
  await Settings.updateOne({ key: 'global' }, { $unset: { [`mailTemplates.${ref.key}.${ref.lang}`]: '' }, $set: { updatedBy: by } });
  await MailTemplateRevision.create({ key: ref.key, lang: ref.lang, version, template: null, createdBy: by });
  return version;
}
