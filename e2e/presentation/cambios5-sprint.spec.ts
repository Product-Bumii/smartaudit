/**
 * Screenshots of the rest of «Cambios 5» (the components not covered by cambios5.spec.ts), one folder per component
 * under docs/cambios-5/:
 *   10-maximo-entrevistas · 11-correo-smtp · 12-textos-de-correos · 13-envios-guardar · 14-acceso-por-correo ·
 *   15-reformulaciones
 * Synthetic data only. Run against a FRESH `npm run dev:local` + `npm start -w apps/web` (mock AI):
 *   npx playwright test -c e2e/screenshots.config.ts cambios5-sprint
 * Screens that differ on staging (Google Workspace SMTP, no link on screen, no «ver enlace» column) are shown as
 * they look there by replacing the local API answer.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { login, logout } from '../helpers';

const DOCS = join(__dirname, '../../docs/cambios-5');
const API = 'http://localhost:3000';
const WEB = 'http://localhost:4200';
const SUPERADMIN = 'superadmin.fundacion@masfamilia.example';
const AUDITOR = 'auditor1@auditoria.example';
const ANDINA = 'Andina Servicios S.A.S. (sintética)';

const dir = (component: string) => {
  const d = join(DOCS, component, 'img');
  mkdirSync(d, { recursive: true });
  return d;
};
const MAX = dir('10-maximo-entrevistas');
const SMTP = dir('11-correo-smtp');
const TEXTS = dir('12-textos-de-correos');
const SEND = dir('13-envios-guardar');
const ACCESS = dir('14-acceso-por-correo');
const REPH = dir('15-reformulaciones');

const noSnack = (page: Page) => page.locator('.mat-mdc-snack-bar-container').waitFor({ state: 'detached', timeout: 15_000 }).catch(() => undefined);
const shot = async (page: Page, folder: string, name: string, fullPage = false) => {
  await noSnack(page);
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(folder, `${name}.png`), fullPage });
};
const shotOf = async (l: Locator, folder: string, name: string) => {
  await noSnack(l.page());
  await l.scrollIntoViewIfNeeded();
  await l.page().waitForTimeout(500);
  await l.screenshot({ path: join(folder, `${name}.png`) });
};
/** Next working day in Bogotá (YYYY-MM-DD): the audit is scheduled, not opening in the past. */
const nextWorkingDay = () => {
  const d = new Date(`${new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date())}T12:00:00Z`);
  do d.setUTCDate(d.getUTCDate() + 1);
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6);
  return d.toISOString().slice(0, 10);
};
/** Whole page with a viewport as tall as the content (a full-page capture leaves the side menu floating mid-page). */
const tall = async (page: Page, folder: string, name: string) => {
  await noSnack(page);
  const size = page.viewportSize()!;
  const height = await page.evaluate<number>('document.documentElement.scrollHeight');
  await page.setViewportSize({ width: size.width, height });
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(folder, `${name}.png`) });
  await page.setViewportSize(size);
};
/** An element with some margin around it. */
const shotAround = async (l: Locator, folder: string, name: string, pad = 24) => {
  await l.scrollIntoViewIfNeeded();
  await l.page().waitForTimeout(500);
  const b = (await l.boundingBox())!;
  await l.page().screenshot({ path: join(folder, `${name}.png`), clip: { x: b.x - pad, y: b.y - pad, width: b.width + 2 * pad, height: b.height + 2 * pad } });
};

const SAMPLE = [
  'correo,sexo,tramo_edad,centro_trabajo,tipo_puesto',
  'ana.demo@andina.example,Mujer,30-40,Sede central,Técnico/a',
  'luis.demo@andina.example,Hombre,41-50,Planta norte,Operario/a',
  'marta.demo@andina.example,Mujer,<30,Sede central,Administrativo/a',
  'SIN_CORREO,Hombre,51-60,Planta norte,Operario/a',
  'SIN_CORREO,Mujer,41-50,Sede central,Técnico/a',
].join('\n');
const EXTRA = ['correo,sexo,tramo_edad,centro_trabajo,tipo_puesto', 'pablo.demo@andina.example,Hombre,30-40,Planta norte,Técnico/a', 'SIN_CORREO,Mujer,>60,Sede central,Administrativo/a'].join('\n');

async function write(page: Page, text: string): Promise<void> {
  // The chat may show only the latest messages: wait until the last one changes.
  const last = () => page.getByTestId('chat-message').last().innerText();
  const before = await last();
  await page.getByTestId('chat-text').fill(text);
  await page.getByTestId('chat-send').click();
  await expect.poll(last, { timeout: 30_000 }).not.toBe(before);
  await expect.poll(last, { timeout: 30_000 }).not.toBe(text);
  await page.waitForTimeout(300);
}

test('cambios 5 sprint screenshots', async ({ page, browser }) => {
  test.setTimeout(600_000);
  page.setDefaultTimeout(30_000);
  page.on('dialog', (d) => void d.accept());
  await page.setViewportSize({ width: 1366, height: 860 });

  // ================= 14 · Acceso: the link only arrives by email (as on staging)
  await page.route('**/api/auth/magic-link', (route) => route.fulfill({ json: { ok: true } }));
  await page.goto('/login');
  await page.getByTestId('login-email').fill('auditora@entidad.example');
  await page.getByTestId('login-submit').click();
  await expect(page.getByTestId('login-sent')).toBeVisible();
  await shot(page, ACCESS, '01-acceso-enlace-enviado');
  await page.unroute('**/api/auth/magic-link');

  // ================= Superadmin: settings, email texts, questionnaire
  await login(page, SUPERADMIN);

  // 11 · Correo por SMTP de Google Workspace (as on staging) and test email
  await page.route('**/api/config/settings/mail', (route) => route.fulfill({ json: { item: { provider: 'smtp', host: 'smtp.gmail.com', user: 'info@bumii.ai', hasPassword: true } } }));
  await page.route('**/api/config/settings/mail/test', (route) => route.fulfill({ json: { ok: true, provider: 'smtp' } }));
  await page.goto('/admin/config/settings');
  await expect(page.getByTestId('mail-status')).toBeVisible();
  await tall(page, SMTP, '01-ajustes');
  await shotOf(page.getByTestId('mail-card'), SMTP, '02-tarjeta-correo');
  await page.getByTestId('mail-test-to').fill('tucorreo@ejemplo.com');
  await page.getByTestId('mail-test-send').click();
  await expect(page.getByTestId('mail-test-result')).toBeVisible();
  await shotOf(page.getByTestId('mail-card'), SMTP, '03-correo-de-prueba-enviado');

  // 10 · Máximo: the percentage over the minimum is a setting
  await shotOf(page.getByTestId('settings-max-over-min').locator('xpath=ancestor::section[1]'), MAX, '03-ajuste-porcentaje-sobre-el-minimo');
  await page.unroute('**/api/config/settings/mail');
  await page.unroute('**/api/config/settings/mail/test');

  // 12 · Textos de los correos
  await page.route('**/api/config/mail-templates/*/*/test', (route) => route.fulfill({ json: { ok: true, provider: 'smtp' } }));
  await page.goto('/admin/config/mail-templates');
  await expect(page.getByTestId('mt-preview')).toBeVisible();
  await tall(page, TEXTS, '01-editor-invitacion');
  await page.getByTestId('mt-subject').fill('{{organization}} · entrevista sobre conciliación (5 minutos)');
  const paragraphs = page.getByTestId('mt-paragraph');
  // A marker inserted with its button where the cursor is.
  await paragraphs.first().fill('Buenos días, equipo de ');
  await page.getByTestId('mt-var-organization').click();
  await paragraphs.first().press('End');
  await paragraphs.first().pressSequentially(':');
  await expect(paragraphs.first()).toHaveValue('Buenos días, equipo de {{organization}}:');
  await expect(page.frameLocator('[data-testid="mt-preview"]').locator('body')).toContainText('Buenos días, equipo de Andina');
  await tall(page, TEXTS, '02-texto-editado-con-vista-previa');
  // Removing a required marker blocks saving.
  const values = await Promise.all((await paragraphs.all()).map((l) => l.inputValue()));
  const withCloses = values.findIndex((v) => v.includes('closes'));
  const original = values[withCloses];
  await paragraphs.nth(withCloses).fill('Puede responder hasta el cierre de la auditoría.');
  await expect(page.getByTestId('mt-issues')).toBeVisible();
  await expect(page.getByTestId('mt-save')).toBeDisabled();
  await shotOf(page.getByTestId('mt-issues').locator('xpath=ancestor::section[1]'), TEXTS, '03-falta-un-dato-obligatorio');
  await paragraphs.nth(withCloses).fill(original);
  await expect(page.getByTestId('mt-issues')).toHaveCount(0);
  await page.getByTestId('mt-save').click();
  await expect(page.getByTestId('mt-status')).toContainText(/editado/i);
  await page.getByTestId('mt-test-to').fill('tucorreo@ejemplo.com');
  await page.getByTestId('mt-test-send').click();
  await expect(page.getByTestId('mt-test-result')).toBeVisible();
  await page.getByTestId('mt-history').evaluate((d) => d.setAttribute('open', ''));
  await page.mouse.wheel(0, -10_000);
  await tall(page, TEXTS, '04-version-guardada-y-prueba');
  // Back to the original text.
  await page.getByTestId('mt-restore').click();
  await page.getByTestId('mt-save').click();
  await expect(page.getByTestId('mt-status')).toContainText(/original/i);
  await page.unroute('**/api/config/mail-templates/*/*/test');

  // 14 · The access email (magic link)
  await page.getByTestId('mt-key-magic_link').click();
  await expect(page.getByTestId('mt-preview')).toBeVisible();
  await shotOf(page.getByTestId('mt-preview').locator('xpath=ancestor::section[1]'), ACCESS, '02-correo-enlace-de-acceso');

  // 15 · Reformulaciones in the questionnaire
  await page.goto('/admin/config/questionnaires');
  await expect(page.getByTestId('q-rephrasing').first()).toBeVisible();
  const row = (code: string) => page.locator('tbody tr').filter({ has: page.locator('td:first-child strong', { hasText: new RegExp(`^${code.replace('.', '\\.')}$`) }) });
  await row('P1').scrollIntoViewIfNeeded();
  const top = (await row('P1').boundingBox())!;
  const bottom = (await row('P3.1').boundingBox())!;
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(REPH, '01-cuestionario-con-reformulaciones.png'), fullPage: true, clip: { x: top.x, y: top.y + (await page.evaluate<number>('window.scrollY')), width: top.width, height: bottom.y + bottom.height - top.y } });
  await logout(page);

  // ================= Auditor: maximum, «Guardar», resend
  await login(page, AUDITOR, 'ICONTEC');
  await page.waitForURL(/\/my\/organizations/);
  await page.locator('tr', { hasText: ANDINA }).getByRole('link', { name: /nueva auditoría/i }).click();
  await expect(page.getByTestId('cf-organization')).toContainText(ANDINA);
  await page.getByTestId('cf-reference').fill('Renovación 2026 · envíos');
  await page.getByTestId('cf-start-date').fill(nextWorkingDay());
  await page.getByTestId('cf-scope').fill('120');
  await page.getByTestId('cf-scope').blur();
  await expect(page.getByTestId('cf-minimum')).toHaveText('20');
  await page.getByTestId('cf-max').fill('30');
  await page.getByTestId('cf-max').blur();
  await expect(page.getByTestId('cf-max-range')).toBeVisible();
  await expect(page.getByTestId('cf-maximum')).toHaveText('30');
  await tall(page, MAX, '01-formulario-maximo-permitido');
  await page.getByTestId('cf-max').fill('31');
  await page.getByTestId('cf-max').blur();
  await expect(page.getByTestId('cf-problems')).toBeVisible();
  await tall(page, MAX, '02-maximo-por-encima-del-limite');
  await page.getByTestId('cf-max').fill('25');
  await page.getByTestId('cf-max').blur();
  await expect(page.getByTestId('cf-problems')).toHaveCount(0);
  await page.getByTestId('cf-submit').click();
  await expect(page.getByTestId('campaign-status')).toHaveText('Borrador');
  const id = page.url().split('/').pop()!;

  // 13 · Nothing is sent until «Guardar»
  await page.getByTestId('sample-file').setInputFiles({ name: 'muestra.csv', mimeType: 'text/csv', buffer: Buffer.from(SAMPLE) });
  await expect(page.getByTestId('campaign-status')).toHaveText('Muestra cargada');
  await expect(page.getByTestId('sending-pending-notice')).toBeVisible();
  await page.mouse.wheel(0, -10_000);
  await shot(page, SEND, '01-aviso-pendiente-de-guardar');
  await shotOf(page.getByTestId('sending-section'), SEND, '02-envios-resumen-y-vista-previa');
  await page.getByTestId('sending-save').click();
  await expect(page.getByTestId('sending-confirmed')).toBeVisible();
  await page.mouse.wheel(0, -10_000);
  await expect(page.getByTestId('scheduled-notice')).toBeVisible();
  await shot(page, SEND, '03-guardado-auditoria-programada');
  await page.request.post(`${API}/api/dev/campaigns/${id}/open-now`);
  await page.reload();
  await expect(page.getByTestId('campaign-status')).toHaveText('En curso');
  // People added while in progress also wait for «Guardar».
  await page.getByTestId('sample-file').setInputFiles({ name: 'muestra-adicional.csv', mimeType: 'text/csv', buffer: Buffer.from(EXTRA) });
  await expect(page.getByTestId('sending-pending')).toBeVisible();
  await shotOf(page.getByTestId('sending-section'), SEND, '04-personas-anadidas-pendientes');
  await page.getByTestId('sending-save').click();
  await expect(page.getByTestId('sending-confirmed')).toBeVisible();
  await page.request.post(`${API}/api/dev/tick`);

  // ================= 15 · The conversation on the phone, with the approved rephrasings
  const outbox = (await (await page.request.get(`${API}/api/dev/outbox`)).json()).items as { to: string; text: string }[];
  const invitation = [...outbox].reverse().find((m) => m.to === 'ana.demo@andina.example' && /\/i\//.test(m.text))!;
  const link = new URL(invitation.text.match(/https?:\/\/\S+\/i\/[A-Za-z0-9_-]+/)![0]);
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'es-ES', isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const p = await phone.newPage();
  p.setDefaultTimeout(30_000);
  await p.goto(`${WEB}${link.pathname}`);
  await p.getByTestId('start-interview').click();
  await expect(p.getByTestId('chat-answer')).toHaveAttribute('data-question', 'P1');
  await p.waitForTimeout(600);
  await p.screenshot({ path: join(REPH, '02-movil-p1-texto-oficial.png') });
  await write(p, 'depende');
  await expect(p.getByTestId('chat-answer')).toHaveAttribute('data-question', 'P1');
  await p.screenshot({ path: join(REPH, '03-movil-p1-repregunta-con-reformulacion.png') });
  await write(p, 'Sí, he oído hablar de él');
  await write(p, 'Por correo');
  await expect(p.getByTestId('chat-answer')).toHaveAttribute('data-question', 'P3.1');
  await write(p, '¿Qué es un mánager efr?');
  await expect(p.getByTestId('chat-answer')).toHaveAttribute('data-question', 'P3.1');
  await p.screenshot({ path: join(REPH, '04-movil-p3-1-explicacion-y-reformulacion.png') });
  for (const [code, text] of [
    ['P3.1', 'No'],
    ['P3.2', 'No'],
    ['P3.3', 'Sí'],
    ['P4', 'Por encima'],
    ['P5', 'Siempre'],
    ['P6', 'Positiva'],
    ['P7', 'Nunca'],
  ]) {
    await expect(p.getByTestId('chat-answer')).toHaveAttribute('data-question', code);
    await write(p, text);
    // A confirmation («¿quiere decir…?») is answered with «Sí».
    if ((await p.getByTestId('chat-answer').getAttribute('data-question')) === code) await write(p, 'Sí, eso es');
  }
  await expect(p.getByTestId('chat-answer')).toHaveAttribute('data-question', 'P10');
  await p.screenshot({ path: join(REPH, '05-movil-p10-con-su-reformulacion.png') });
  await phone.close();

  // ================= 13 · Resend, 14 · progress without the test link (as on staging)
  await page.route('**/api/campaigns/*/progress', async (route) => {
    const res = await route.fetch();
    route.fulfill({ response: res, json: { ...(await res.json()), testLinks: false } });
  });
  await page.goto(`/campaigns/${id}`);
  await expect(page.getByTestId('resend-invitations')).toBeVisible();
  await page.getByTestId('resend-invitations').click();
  await expect(page.getByTestId('resend-history')).toBeVisible();
  await page.request.post(`${API}/api/dev/tick`);
  await page.reload();
  await expect(page.getByTestId('resend-history')).toContainText(/\d+ de \d+/);
  await shotAround(page.getByTestId('resend-block'), SEND, '05-reenviar-invitaciones');
  await shotOf(page.getByTestId('progress-section'), ACCESS, '03-avance-sin-enlace-en-pantalla');
});
