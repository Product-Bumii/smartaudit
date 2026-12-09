/**
 * Sends of an audit under the auditor's control (decision 107):
 * - «Guardar»: nothing is sent until the auditor reviews who receives the invitation, when and with which text, and
 *   saves. It is needed again after editing the audit or replacing the sample, and for people added while it is open.
 * - Manual resend of the invitation to people who have not completed (sent by the worker, once per person).
 */
import type { Request } from 'express';
import { renderTemplate, type TemplateOverrides } from '@smartaudit/mail';
import { isAvailableLanguage, shouldRemind, type Language, type RespondentStatus, type SendingStateDto } from '@smartaudit/shared';
import type { AppContext } from '../context';
import { audit } from '../lib/audit';
import { conflict } from '../lib/errors';
import { Campaign, getSettings, Organization, ParticipantContact, Respondent, User } from '../models';
import { DATE_LOCALE, resendKind } from './scheduler';

type CampaignDocument = InstanceType<typeof Campaign>;

interface ContactRow {
  respondentId: unknown;
  noEmail: boolean;
  revokedAt?: Date | null;
  pendingConfirmation?: boolean | null;
  sends: { kind?: string | null }[];
}

async function emailsOf(ctx: AppContext, ids: unknown[]): Promise<Map<string, string>> {
  const users = await User.find({ _id: { $in: ids.filter(Boolean) } }, { emailEncrypted: 1 }).lean();
  return new Map(users.map((u) => [String(u._id), ctx.crypto.decrypt(u.emailEncrypted)]));
}

/** Invitation as people will receive it: language of the organization, edited text if any, a sample link. */
async function invitationPreview(ctx: AppContext, c: CampaignDocument) {
  const org = await Organization.findById(c.organizationId, { name: 1, defaultLanguage: 1 }).lean();
  const language: Language = org && isAvailableLanguage(org.defaultLanguage) ? (org.defaultLanguage as Language) : 'es';
  const w = c.window;
  if (!w?.closesAt) return { language, invitation: null };
  const closes = new Intl.DateTimeFormat(DATE_LOCALE[language], { dateStyle: 'long', timeZone: w.timeZone as string }).format(new Date(w.closesAt));
  const overrides = ((await getSettings()).mailTemplates ?? {}) as TemplateOverrides;
  const mail = renderTemplate('invitation', language, { url: `${ctx.config.appUrl}/i/…`, organization: org?.name ?? '', closes }, overrides);
  return { language, invitation: { subject: mail.subject, html: mail.html } };
}

export async function sendingState(ctx: AppContext, c: CampaignDocument): Promise<SendingStateDto> {
  const now = ctx.now();
  const contacts = (await ParticipantContact.find({ campaignId: c._id }, { respondentId: 1, noEmail: 1, revokedAt: 1, pendingConfirmation: 1, sends: 1 }).lean()) as ContactRow[];
  const statuses = new Map((await Respondent.find({ campaignId: c._id }, { status: 1 }).lean()).map((r) => [String(r._id), r.status as RespondentStatus]));
  const live = contacts.filter((x) => !x.revokedAt);
  const opensAt = c.window?.opensAt ? new Date(c.window.opensAt) : null;
  const closesAt = c.window?.closesAt ? new Date(c.window.closesAt) : null;
  const windowOpen = !!opensAt && !!closesAt && now >= opensAt && now <= closesAt;

  // What «Guardar» would release.
  let state: SendingStateDto['state'] = 'closed';
  let released: ContactRow[] = [];
  if (c.status === 'borrador') state = 'not_ready';
  else if (c.status === 'muestra_cargada') {
    released = live;
    state = c.sendConfirmation ? 'confirmed' : 'pending';
  } else if (c.status === 'en_curso') {
    released = live.filter((x) => x.pendingConfirmation);
    state = released.length ? 'pending' : 'confirmed';
  }
  const immediate = c.status === 'en_curso' || (!!opensAt && now >= opensAt);

  // Manual resend: people who got the invitation and have not completed, while the window is open.
  const resendable = live.filter((x) => !x.noEmail && !x.pendingConfirmation && x.sends.some((s) => s.kind === 'invitation') && shouldRemind(statuses.get(String(x.respondentId)) ?? 'completed'));
  const resends = (c.invitationResends ?? []) as { n: number; at: Date; by: unknown; recipients: number }[];
  const names = await emailsOf(ctx, [c.sendConfirmation?.by, ...resends.map((r) => r.by)]);
  const { language, invitation } = await invitationPreview(ctx, c);

  return {
    state,
    release: {
      withEmail: released.filter((x) => !x.noEmail).length,
      noEmail: released.filter((x) => x.noEmail).length,
      sendAt: c.status === 'en_curso' ? now.toISOString() : (opensAt?.toISOString() ?? null),
      immediate,
    },
    timeZone: (c.window?.timeZone as string | undefined) ?? null,
    closesAt: closesAt?.toISOString() ?? null,
    reminders: ((c.window?.reminders ?? []) as { businessDay: number; sendAt: string | Date }[]).map((r) => ({ businessDay: r.businessDay, sendAt: new Date(r.sendAt).toISOString() })),
    language,
    invitation,
    confirmedAt: c.sendConfirmation?.at ? new Date(c.sendConfirmation.at).toISOString() : null,
    confirmedBy: c.sendConfirmation?.by ? (names.get(String(c.sendConfirmation.by)) ?? null) : null,
    resend: {
      allowed: c.status === 'en_curso' && windowOpen && resendable.length > 0,
      recipients: resendable.length,
      history: resends.map((r) => ({
        n: r.n,
        at: new Date(r.at).toISOString(),
        by: names.get(String(r.by)) ?? null,
        recipients: r.recipients,
        sent: contacts.filter((x) => x.sends.some((s) => s.kind === resendKind(r.n))).length,
      })),
    },
  };
}

/** «Guardar»: releases the sends shown to the auditor (409 NOTHING_TO_CONFIRM if there is nothing pending). */
export async function confirmSending(ctx: AppContext, req: Request, c: CampaignDocument): Promise<void> {
  const before = await sendingState(ctx, c);
  if (before.state !== 'pending') throw conflict('NOTHING_TO_CONFIRM', { state: before.state });
  const at = ctx.now();
  await Campaign.updateOne({ _id: c._id }, { $set: { sendConfirmation: { at, by: req.user!.id } } });
  await ParticipantContact.updateMany({ campaignId: c._id, pendingConfirmation: true }, { $set: { pendingConfirmation: false } });
  await audit(req, {
    action: 'campaign.sending_confirmed',
    resourceType: 'campaign',
    resourceId: String(c._id),
    organizationId: String(c.organizationId),
    meta: { status: c.status, withEmail: before.release.withEmail, noEmail: before.release.noEmail, immediate: before.release.immediate },
  });
}

/** Asks the worker to send the invitation again to everyone who has not completed (409 RESEND_NOT_ALLOWED). */
export async function requestResend(ctx: AppContext, req: Request, c: CampaignDocument): Promise<number> {
  const state = await sendingState(ctx, c);
  if (!state.resend.allowed) throw conflict('RESEND_NOT_ALLOWED');
  const n = (c.invitationResends?.length ?? 0) + 1;
  await Campaign.updateOne({ _id: c._id }, { $push: { invitationResends: { n, at: ctx.now(), by: req.user!.id, recipients: state.resend.recipients } } });
  await audit(req, { action: 'campaign.invitations_resend', resourceType: 'campaign', resourceId: String(c._id), organizationId: String(c.organizationId), meta: { n, recipients: state.resend.recipients } });
  return state.resend.recipients;
}
