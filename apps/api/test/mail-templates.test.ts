/**
 * Configuración → Correos (decision 106): superadmins edit the texts of the emails people receive, per language,
 * with checks, preview, test email, history and «restore the original». Every sender uses the edited text.
 */
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_TEMPLATES } from '@smartaudit/mail';
import { SEED_USERS } from '../../../seed/seed-lib';
import { AuditLog } from '../src/models';
import { sessionFor, startTestEnv, type TestEnv } from './helpers';
import { openWindow, sampleCsv, scheduledCampaign } from './phase2-helpers';

let env: TestEnv;
let superadmin: string;
let superBumii: string;
let coordinator: string;
let auditor: string;

const INVITATION = {
  subject: 'Participa en la entrevista de {{ organization }}',
  heading: 'tu opinión cuenta',
  body: ['Hola:', '{{organization}} quiere saber cómo vives la conciliación. Tienes hasta el {{closes}}.', '{{button}}'],
  button: 'Responder ahora',
};
const api = (cookie: string) => ({
  get: (p: string) => request(env.app).get(`/api/config${p}`).set('Cookie', cookie),
  post: (p: string, body: object) => request(env.app).post(`/api/config${p}`).set('Cookie', cookie).send(body),
  put: (p: string, body: object) => request(env.app).put(`/api/config${p}`).set('Cookie', cookie).send(body),
  del: (p: string) => request(env.app).delete(`/api/config${p}`).set('Cookie', cookie),
});

beforeAll(async () => {
  env = await startTestEnv();
  superadmin = await sessionFor(env, SEED_USERS.superFundacion);
  superBumii = await sessionFor(env, SEED_USERS.superBumii);
  coordinator = await sessionFor(env, SEED_USERS.coordinatorCO, env.entities.CO);
  auditor = await sessionFor(env, SEED_USERS.auditorMulti, env.entities.CO);
}, 120_000);
afterAll(() => env?.stop());

describe('email texts (Configuración → Correos)', () => {
  it('lists the 4 emails people receive in the 4 offered languages, with the original text', async () => {
    const { items } = (await api(superadmin).get('/mail-templates').expect(200)).body;
    expect(items).toHaveLength(16);
    expect(new Set(items.map((i: { key: string }) => i.key))).toEqual(new Set(['magic_link', 'account_created', 'invitation', 'reminder']));
    expect(new Set(items.map((i: { lang: string }) => i.lang))).toEqual(new Set(['es', 'en', 'pt', 'fr']));
    const inv = items.find((i: { key: string; lang: string }) => i.key === 'invitation' && i.lang === 'es');
    expect(inv).toMatchObject({ customized: false, version: 0, updatedBy: null, template: DEFAULT_TEMPLATES.invitation.es, variables: { allowed: ['organization', 'closes'], required: ['organization', 'closes'] } });
  });

  it('previews a draft with example values and its issues', async () => {
    const ok = (await api(superadmin).post('/mail-templates/invitation/es/preview', { template: INVITATION }).expect(200)).body;
    expect(ok.subject).toBe('Participa en la entrevista de Andina Servicios SAS');
    expect(ok.html).toContain('hasta el 23 de diciembre de 2026');
    expect(ok.html).toContain('responder ahora');
    expect(ok.issues).toEqual([]);
    const bad = (await api(superadmin).post('/mail-templates/invitation/es/preview', { template: { ...INVITATION, subject: 'Hola', body: ['Hola {{nombre}}', '{{button}}'] } }).expect(200)).body;
    expect(bad.issues).toEqual([
      { code: 'UNKNOWN_VARIABLE', variable: 'nombre' },
      { code: 'MISSING_VARIABLE', variable: 'organization' },
      { code: 'MISSING_VARIABLE', variable: 'closes' },
    ]);
  });

  it('does not save a text that does not pass the checks', async () => {
    const res = await api(superadmin).put('/mail-templates/invitation/es', { template: { ...INVITATION, body: ['Hasta el {{closes}}.'] } }).expect(422);
    expect(res.body.error.code).toBe('INVALID_TEMPLATE');
    expect(res.body.error.details.issues).toEqual([{ code: 'BUTTON_COUNT', count: 0 }]);
  });

  it('saves a text (normalized), with version, author and audit log', async () => {
    const { item } = (await api(superadmin).put('/mail-templates/invitation/es', { template: INVITATION }).expect(200)).body;
    expect(item).toMatchObject({ customized: true, version: 1, updatedBy: SEED_USERS.superFundacion });
    expect(item.template.subject).toBe('Participa en la entrevista de {{organization}}');
    expect(await AuditLog.countDocuments({ action: 'config.mail_template.update' })).toBe(1);
  });

  it('invitations use the edited text; other languages keep the original', async () => {
    env.mail.clear();
    const id = await scheduledCampaign(env, auditor, sampleCsv(2, 'tpl', 0));
    await openWindow(env, id);
    const sent = env.mail.outbox.filter((m) => m.to.startsWith('tpl'));
    expect(sent).toHaveLength(2);
    expect(sent[0].subject).toMatch(/^Participa en la entrevista de /);
    expect(sent[0].text).toContain('/i/');
    expect(sent[0].html).toContain('responder ahora');
    const { items } = (await api(superadmin).get('/mail-templates').expect(200)).body;
    expect(items.find((i: { key: string; lang: string }) => i.key === 'invitation' && i.lang === 'en').customized).toBe(false);
  });

  it('keeps the history and can go back to the original text', async () => {
    await api(superBumii).put('/mail-templates/invitation/es', { template: { ...INVITATION, button: 'Empezar' } }).expect(200);
    const { item } = (await api(superBumii).del('/mail-templates/invitation/es').expect(200)).body;
    expect(item).toMatchObject({ customized: false, version: 3, updatedBy: SEED_USERS.superBumii, template: DEFAULT_TEMPLATES.invitation.es });
    const { items } = (await api(superadmin).get('/mail-templates/invitation/es/history').expect(200)).body;
    expect(items.map((r: { version: number; template: { button: string } | null; by: string }) => [r.version, r.template?.button ?? null, r.by])).toEqual([
      [3, null, SEED_USERS.superBumii],
      [2, 'Empezar', SEED_USERS.superBumii],
      [1, 'Responder ahora', SEED_USERS.superFundacion],
    ]);
    expect(await AuditLog.countDocuments({ action: 'config.mail_template.restore' })).toBe(1);
  });

  it('sends the draft as a test, with «[Prueba]» and example values', async () => {
    env.mail.clear();
    const res = (await api(superadmin).post('/mail-templates/reminder/pt/test', { to: 'alguien@bumii.ai', template: DEFAULT_TEMPLATES.reminder.pt }).expect(200)).body;
    expect(res).toEqual({ ok: true, provider: 'memory', skipped: true });
    expect(env.mail.outbox[0].subject).toBe('[Prueba] Lembrete: a sua opinião sobre a conciliação na Andina Servicios SAS');
    await api(superadmin).post('/mail-templates/reminder/pt/test', { to: 'alguien@bumii.ai', template: { ...DEFAULT_TEMPLATES.reminder.pt, body: ['x', '{{button}}'] } }).expect(422);
  });

  it('only for superadmins; unknown emails or languages (and catalan) are 404', async () => {
    await api(auditor).get('/mail-templates').expect(403);
    await api(coordinator).put('/mail-templates/invitation/es', { template: INVITATION }).expect(403);
    await api(superadmin).get('/mail-templates/mail_test/es/history').expect(404);
    await api(superadmin).get('/mail-templates/invitation/ca/history').expect(404);
    await api(superadmin).put('/mail-templates/invitation/de', { template: INVITATION }).expect(404);
  });
});
