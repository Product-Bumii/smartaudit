/**
 * Decision 107: no email goes out without the auditor's «Guardar» (after loading or replacing the sample, after
 * editing the audit, and for people added while it is open), and the auditor can resend the invitation by hand.
 */
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SEED_USERS } from '../../../seed/seed-lib';
import { runScheduler } from '../src/services/scheduler';
import { AuditLog, Campaign, Settings } from '../src/models';
import { campaignInput, sessionFor, startTestEnv, type TestEnv } from './helpers';
import { firstOption, invitationTokens, participant, runInterview, sampleCsv } from './phase2-helpers';

let env: TestEnv;
let auditor: string;
let coordinator: string;

const api = (path: string) => `/api/campaigns${path}`;
const state = async (id: string) => (await request(env.app).get(api(`/${id}/sending`)).set('Cookie', auditor).expect(200)).body;
const confirm = (id: string) => request(env.app).post(api(`/${id}/sending/confirm`)).set('Cookie', auditor);
const at = (iso: string) => {
  const t = new Date(iso);
  env.ctx.now = () => t;
};
const sentTo = (prefix: string) => env.mail.outbox.filter((m) => m.to.startsWith(prefix));

async function draftWithSample(prefix: string, n = 3, noEmailEvery = 0): Promise<string> {
  const id = (await request(env.app).post(api('')).set('Cookie', auditor).send(campaignInput({ interviewStartDate: '2026-11-16' })).expect(201)).body.campaign.id as string;
  await request(env.app).post(api(`/${id}/sample`)).set('Cookie', auditor).attach('file', sampleCsv(n, prefix, noEmailEvery), 'm.csv').expect(200);
  return id;
}

beforeAll(async () => {
  env = await startTestEnv();
  auditor = await sessionFor(env, SEED_USERS.auditorMulti, env.entities.CO);
  coordinator = await sessionFor(env, SEED_USERS.coordinatorCO, env.entities.CO);
}, 120_000);
afterAll(() => env?.stop());

describe('«Guardar» before any email (decision 107)', () => {
  it('after loading the sample nothing is sent, not even on the start date, until the auditor saves', async () => {
    at('2026-11-12T12:00:00Z');
    const id = await draftWithSample('g1-', 3, 3);
    const s = await state(id);
    expect(s).toMatchObject({ state: 'pending', release: { withEmail: 2, noEmail: 1, immediate: false }, language: 'es', confirmedAt: null });
    expect(s.release.sendAt).toBe('2026-11-16T14:00:00.000Z');
    expect(s.invitation.subject).toMatch(/^Tu opinión sobre la conciliación en /);
    expect(s.invitation.html).toContain('/i/…');

    env.mail.clear();
    at('2026-11-17T15:00:00Z');
    await runScheduler(env.ctx);
    expect((await Campaign.findById(id).lean())!.status).toBe('muestra_cargada');
    expect(sentTo('g1-')).toHaveLength(0);
    expect((await state(id)).release.immediate).toBe(true);

    await confirm(id).expect(200);
    expect(await state(id)).toMatchObject({ state: 'confirmed', confirmedBy: SEED_USERS.auditorMulti });
    await confirm(id).expect(409);
    await runScheduler(env.ctx);
    expect((await Campaign.findById(id).lean())!.status).toBe('en_curso');
    expect(sentTo('g1-')).toHaveLength(2);
    expect(await AuditLog.findOne({ action: 'campaign.sending_confirmed', resourceId: id }).lean()).toMatchObject({ meta: { withEmail: 2, noEmail: 1, immediate: true } });
  });

  it('editing the audit or replacing the sample needs «Guardar» again', async () => {
    at('2026-11-12T12:00:00Z');
    const id = await draftWithSample('g2-');
    await confirm(id).expect(200);
    await request(env.app).put(api(`/${id}`)).set('Cookie', auditor).send(campaignInput({ interviewStartDate: '2026-11-16', reference: 'Otra' })).expect(200);
    expect((await state(id)).state).toBe('pending');
    await confirm(id).expect(200);
    await request(env.app).post(api(`/${id}/sample`)).set('Cookie', auditor).attach('file', sampleCsv(4, 'g2b-'), 'm.csv').expect(200);
    expect(await state(id)).toMatchObject({ state: 'pending', release: { withEmail: 4 } });
  });

  it('the invitation shown is the text in use (edited from Configuración → Correos)', async () => {
    at('2026-11-12T12:00:00Z');
    const id = await draftWithSample('g3-');
    await Settings.updateOne({ key: 'global' }, { $set: { 'mailTemplates.invitation.es': { subject: 'Entrevista en {{organization}}', body: ['Hasta el {{closes}}.', '{{button}}'], button: 'Ir' } } });
    try {
      expect((await state(id)).invitation.subject).toMatch(/^Entrevista en /);
    } finally {
      await Settings.updateOne({ key: 'global' }, { $unset: { 'mailTemplates.invitation': '' } });
    }
  });

  it('people added while the audit is open wait for «Guardar»', async () => {
    at('2026-11-12T12:00:00Z');
    const id = await draftWithSample('g4-', 2);
    await confirm(id).expect(200);
    at('2026-11-17T15:00:00Z');
    await runScheduler(env.ctx);
    await request(env.app).post(api(`/${id}/sample?mode=append`)).set('Cookie', auditor).attach('file', sampleCsv(2, 'g4new-'), 'm.csv').expect(200);
    expect(await state(id)).toMatchObject({ state: 'pending', release: { withEmail: 2, noEmail: 0, immediate: true } });
    env.mail.clear();
    await runScheduler(env.ctx);
    expect(sentTo('g4new-')).toHaveLength(0);
    await confirm(id).expect(200);
    await runScheduler(env.ctx);
    expect(sentTo('g4new-')).toHaveLength(2);
    expect(sentTo('g4-')).toHaveLength(0);
  });

  it('only the lead auditor', async () => {
    at('2026-11-12T12:00:00Z');
    const id = await draftWithSample('g5-');
    await request(env.app).get(api(`/${id}/sending`)).set('Cookie', coordinator).expect(403);
    await request(env.app).post(api(`/${id}/sending/confirm`)).set('Cookie', coordinator).expect(403);
  });
});

describe('manual resend of the invitation (decision 107)', () => {
  it('goes once, only to people who got the invitation and have not completed', async () => {
    at('2026-11-12T12:00:00Z');
    const id = await draftWithSample('r1-', 3);
    expect((await state(id)).resend).toMatchObject({ allowed: false, recipients: 0 });
    await request(env.app).post(api(`/${id}/invitations/resend`)).set('Cookie', auditor).expect(409);
    await confirm(id).expect(200);
    at('2026-11-17T15:00:00Z');
    await runScheduler(env.ctx);
    // One person completes.
    const token = invitationTokens(env).get('r1-001@demo.example')!;
    await runInterview((await participant(env, token)).agent, firstOption);
    expect((await state(id)).resend).toMatchObject({ allowed: true, recipients: 2 });

    env.mail.clear();
    const after = (await request(env.app).post(api(`/${id}/invitations/resend`)).set('Cookie', auditor).expect(200)).body;
    expect(after.resend.history).toEqual([expect.objectContaining({ n: 1, recipients: 2, sent: 0, by: SEED_USERS.auditorMulti })]);
    await runScheduler(env.ctx);
    await runScheduler(env.ctx);
    expect(sentTo('r1-').map((m) => m.to).sort()).toEqual(['r1-002@demo.example', 'r1-003@demo.example']);
    expect(sentTo('r1-')[0].subject).toMatch(/^Tu opinión sobre la conciliación en /);
    expect((await state(id)).resend.history[0].sent).toBe(2);
    expect(await AuditLog.countDocuments({ action: 'campaign.invitations_resend', resourceId: id })).toBe(1);
    await request(env.app).post(api(`/${id}/invitations/resend`)).set('Cookie', coordinator).expect(403);
  });
});

describe('maintenance: change the email of an internal user (user-email.cjs)', () => {
  it('re-encrypts and re-hashes every account with that email; refuses a duplicate in the same entity', async () => {
    const { changeUserEmail } = await import('../src/user-email');
    const { User } = await import('../src/models');
    expect(await changeUserEmail(env.ctx.crypto, SEED_USERS.superFundacion, 'JAznar@MasFamilia.org')).toBe(1);
    const u = (await User.findOne({ emailHash: env.ctx.crypto.hash('jaznar@masfamilia.org') }).lean())!;
    expect(u.role).toBe('SUPERADMIN_FUNDACION');
    expect(env.ctx.crypto.decrypt(u.emailEncrypted)).toBe('jaznar@masfamilia.org');
    expect(await AuditLog.countDocuments({ action: 'user.email_changed' })).toBe(1);
    await expect(changeUserEmail(env.ctx.crypto, SEED_USERS.superFundacion, 'otra@masfamilia.org')).rejects.toThrow('No user has the current email');
    await expect(changeUserEmail(env.ctx.crypto, SEED_USERS.superBumii, 'jaznar@masfamilia.org')).rejects.toThrow('already exists');
    // The new email signs in.
    await request(env.app).post('/api/auth/magic-link').send({ email: 'jaznar@masfamilia.org' }).expect(202);
    expect(env.mail.outbox.at(-1)!.to).toBe('jaznar@masfamilia.org');
  });
});
