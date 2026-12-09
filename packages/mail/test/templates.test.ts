import { describe, expect, it } from 'vitest';
import { LANGUAGES } from '@smartaudit/shared';
import { DEFAULT_TEMPLATES, DisabledMailProvider, isReservedDomain, MemoryMailProvider, renderTemplate, SKIPPED_RESERVED_DOMAIN, SmtpMailProvider, TEMPLATE_KEYS } from '../src';

describe('mail templates', () => {
  it('exist for every key and language', () => {
    for (const k of TEMPLATE_KEYS) for (const l of LANGUAGES) expect(DEFAULT_TEMPLATES[k][l].subject).toBeTruthy();
  });

  it('renders the magic link with brand footer and escaped values', () => {
    const m = renderTemplate('magic_link', 'es', { url: 'https://efr.bumii.ai/auth/verify?token=a&b', minutes: '15' });
    expect(m.subject).toBe('Tu enlace de acceso a SmartAudit efr');
    expect(m.html).toContain('href="https://efr.bumii.ai/auth/verify?token=a&amp;b"');
    expect(m.html).toContain('powered by Bumii');
    expect(m.html).toContain('#FF6600');
    expect(m.html).toContain('>tu enlace de acceso</h1>');
    expect(m.html).toContain('www.soyefr.org');
    expect(m.text).toContain('caduca en 15 minutos');
    expect(m.text).toContain('https://efr.bumii.ai/auth/verify?token=a&b');
  });

  it('escapes HTML in variables', () => {
    const m = renderTemplate('account_created', 'en', { role: '<b>x</b>', organization: 'A&B', url: 'u' });
    expect(m.html).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(m.html).toContain('A&amp;B');
  });

  it('uses database overrides when present', () => {
    const m = renderTemplate('magic_link', 'ca', { url: 'u' }, { magic_link: { ca: { subject: 'Hola {{x}}', body: ['b'] } } });
    expect(m.subject).toBe('Hola ');
  });

  it('disabled provider drops messages', async () => {
    expect(await new DisabledMailProvider().send({ to: 'a@example.com', subject: 's', html: 'h', text: 't' })).toEqual({ messageId: 'disabled' });
  });

  it('memory provider stores messages', async () => {
    const p = new MemoryMailProvider();
    await p.send({ to: 'a@example.com', subject: 's', html: 'h', text: 't' });
    expect(p.outbox).toHaveLength(1);
    p.clear();
    expect(p.outbox).toHaveLength(0);
  });
});

describe('reserved test domains (staging uses synthetic .example addresses)', () => {
  it('recognizes RFC 2606 / 6761 names', () => {
    for (const e of ['a@demo.example', 'a@x.test', 'a@foo.invalid', 'a@host.localhost', 'a@example.com', 'a@mail.example.org', 'A@B.EXAMPLE.', 'a@example.net'])
      expect(isReservedDomain(e)).toBe(true);
    for (const e of ['info@bumii.ai', 'a@example.co', 'a@myexample.com', 'a@testing.es', 'a@example.com.co']) expect(isReservedDomain(e)).toBe(false);
  });
  it('the SMTP adapter skips them only when asked, without connecting', async () => {
    const opts = { host: '127.0.0.1', port: 9, secure: false, from: { name: 'x', address: 'x@bumii.ai' } };
    const msg = { to: 'a@demo.example', subject: 's', html: '', text: '' };
    expect(await new SmtpMailProvider({ ...opts, skipReservedDomains: true }).send(msg)).toEqual({ messageId: SKIPPED_RESERVED_DOMAIN });
    await expect(new SmtpMailProvider(opts).send(msg)).rejects.toThrow();
  });
});

describe('mail_test template', () => {
  it('names the server', () => {
    const m = renderTemplate('mail_test', 'es', { server: 'https://efr-staging.bumii.ai' });
    expect(m.subject).toBe('Correo de prueba de SmartAudit efr');
    expect(m.text).toContain('https://efr-staging.bumii.ai');
  });
});
