/**
 * Mail over SMTP: the settings page shows the transport of the server and sends a test email; every email
 * (also invitations and reminders) uses the sender configured in `settings`.
 */
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SEED_USERS } from '../../../seed/seed-lib';
import { createMailProvider } from '../src/bootstrap';
import { loadConfig } from '../src/config';
import { AuditLog, Settings } from '../src/models';
import { sessionFor, startTestEnv, TEST_ENV, type TestEnv } from './helpers';
import { openWindow, sampleCsv, scheduledCampaign } from './phase2-helpers';

let env: TestEnv;
let superadmin: string;
let auditor: string;

beforeAll(async () => {
  env = await startTestEnv();
  superadmin = await sessionFor(env, SEED_USERS.superFundacion);
  auditor = await sessionFor(env, SEED_USERS.auditorMulti, env.entities.CO);
  await Settings.updateOne({ key: 'global' }, { $set: { mailFromName: 'SmartAudit efr', mailFromAddress: 'info@bumii.ai' } });
}, 120_000);
afterAll(() => env?.stop());

describe('mail settings', () => {
  it('shows the transport of the server, never the password', async () => {
    const res = await request(env.app).get('/api/config/settings/mail').set('Cookie', superadmin).expect(200);
    expect(res.body.item).toEqual({ provider: 'memory', host: null, user: null, hasPassword: false });
    expect(JSON.stringify(res.body)).not.toMatch(/pass"/i);
  });

  it('sends a test email with the configured sender and logs only the outcome', async () => {
    env.mail.clear();
    const res = await request(env.app).post('/api/config/settings/mail/test').set('Cookie', superadmin).send({ to: 'Someone@Bumii.ai' }).expect(200);
    expect(res.body).toEqual({ ok: true, provider: 'memory', skipped: true }); // memory: kept, not sent
    expect(env.mail.outbox).toHaveLength(1);
    expect(env.mail.outbox[0]).toMatchObject({ to: 'someone@bumii.ai', subject: 'Correo de prueba de SmartAudit efr', from: { name: 'SmartAudit efr', address: 'info@bumii.ai' } });
    const log = await AuditLog.findOne({ action: 'settings.mail_test' }).lean();
    expect(log!.meta).toEqual({ ok: true, provider: 'memory' });
    expect(JSON.stringify(log)).not.toContain('someone@');
  });

  it('reports the SMTP error instead of failing', async () => {
    const send = env.mail.send.bind(env.mail);
    env.mail.send = async () => {
      throw new Error('Invalid login: 535-5.7.8 Username and Password not accepted');
    };
    try {
      const res = await request(env.app).post('/api/config/settings/mail/test').set('Cookie', superadmin).send({ to: 'someone@bumii.ai' }).expect(200);
      expect(res.body).toEqual({ ok: false, provider: 'memory', error: 'Invalid login: 535-5.7.8 Username and Password not accepted' });
    } finally {
      env.mail.send = send;
    }
  });

  it('validates the address and is only for superadmins', async () => {
    await request(env.app).post('/api/config/settings/mail/test').set('Cookie', superadmin).send({ to: 'not-an-email' }).expect(400);
    await request(env.app).post('/api/config/settings/mail/test').set('Cookie', auditor).send({ to: 'someone@bumii.ai' }).expect(403);
    await request(env.app).get('/api/config/settings/mail').set('Cookie', auditor).expect(403);
  });
});

describe('sender of participant emails', () => {
  it('invitations use the sender configured in settings', async () => {
    env.mail.clear();
    const id = await scheduledCampaign(env, auditor, sampleCsv(2, 'mail', 0));
    await openWindow(env, id);
    const invitations = env.mail.outbox.filter((m) => m.to.startsWith('mail0'));
    expect(invitations).toHaveLength(2);
    for (const m of invitations) expect(m.from).toEqual({ name: 'SmartAudit efr', address: 'info@bumii.ai' });
  });
});

describe('SMTP transport by environment', () => {
  const smtp = (NODE_ENV: string) => createMailProvider(loadConfig({ ...TEST_ENV, NODE_ENV, MAIL_PROVIDER: 'smtp', SMTP_HOST: '127.0.0.1', SMTP_PORT: '9' }));
  it('on staging and production, test domains are not sent (they would bounce to the sender)', async () => {
    expect(await smtp('staging').send({ to: 'a@demo.example', subject: 's', html: '', text: '' })).toEqual({ messageId: 'skipped-reserved-domain' });
  });
  it('in development they are sent (Mailpit catches them)', async () => {
    await expect(smtp('development').send({ to: 'a@demo.example', subject: 's', html: '', text: '' })).rejects.toThrow();
  });
});
