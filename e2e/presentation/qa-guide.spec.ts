/**
 * Screenshots of the QA guide (docs/qa/guia-qa.md and its HTML copy), in Spanish, with synthetic data.
 * Run against a FRESH `npm run dev:local` + `npm start -w apps/web`:
 *   npx playwright test -c e2e/screenshots.config.ts qa-guide
 * The login screen is shown as on staging (no link on screen): the dev link is removed from the response.
 */
import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { login, logout } from '../helpers';

const OUT = join(__dirname, '../../docs/qa/img');
mkdirSync(OUT, { recursive: true });
const API = 'http://localhost:3000';
const WEB = 'http://localhost:4200';
const SUPERADMIN = 'superadmin.fundacion@masfamilia.example';
const COORDINATOR = 'coordinacion@icontec.example';
const AUDITOR = 'auditor1@auditoria.example';
const ANDINA = 'Andina Servicios S.A.S. (sintética)';

const noSnack = (page: Page) => page.locator('.mat-mdc-snack-bar-container').waitFor({ state: 'detached', timeout: 15_000 }).catch(() => undefined);
const shot = async (page: Page, name: string, fullPage = false) => {
  await noSnack(page);
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(OUT, `${name}.png`), fullPage });
};
const shotOf = async (l: Locator, name: string) => {
  await noSnack(l.page());
  await l.scrollIntoViewIfNeeded();
  await l.page().waitForTimeout(500);
  await l.screenshot({ path: join(OUT, `${name}.png`) });
};
const todayBogota = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date());

// 2 people with email (the invitation) and 5 with paper codes (they answer through the participant API).
const SAMPLE = [
  'correo,sexo,tramo_edad,centro_trabajo,tipo_puesto',
  'ana.qa@andina.example,Mujer,30-40,Sede central,Técnico/a',
  'luis.qa@andina.example,Hombre,41-50,Planta norte,Operario/a',
  'SIN_CORREO,Mujer,<30,Sede central,Administrativo/a',
  'SIN_CORREO,Hombre,51-60,Planta norte,Operario/a',
  'SIN_CORREO,Mujer,41-50,Sede central,Técnico/a',
  'SIN_CORREO,Mujer,30-40,Planta norte,Técnico/a',
  'SIN_CORREO,Hombre,30-40,Sede central,Administrativo/a',
].join('\n');
const BAD_SAMPLE = ['correo,nombre,sexo,tramo_edad,centro_trabajo,tipo_puesto', 'no-es-un-correo,Ana,X,30-40,Sede central,Técnico/a', 'luis@andina.example,Luis,Hombre,90,,Operario/a'].join('\n');

type Script = Record<string, string | string[]>;
const PEOPLE: Script[] = [
  { P2: 'Por la intranet y por correo', P4: 'Por encima', P5: 'Siempre', P6: 'Positiva', P7: 'Algunas veces', 'P7.1': 'Con tiempo libre', P10: 'Me llamo Laura y mi jefe Pedro me deja salir antes para recoger a mis hijos.' },
  { P2: 'En las reuniones', 'P3.1': 'No', P4: 'En la media', P5: 'Algunas veces', P6: 'Neutra', P7: 'Nunca', P10: 'Más flexibilidad horaria en verano, por favor.' },
  { P2: 'Por correo', P4: 'Por encima', P5: 'Siempre', P6: 'Positiva', P7: 'Siempre', 'P7.1': 'Me lo pagan con dinero', P10: 'Todo bien.' },
  { P1: 'No', P2: 'No me han informado', P4: 'Por debajo', P5: 'Nunca', P6: 'Negativa', P7: 'Siempre', 'P7.1': 'No', P10: 'Hacemos muchas horas extra en el cierre de mes.' },
  // Unclear on purpose: goes to the auditor's review.
  { P2: 'En reuniones', P4: 'En la media', P5: ['depende', 'depende', 'depende'], P6: 'Positiva', P7: 'Nunca', P10: 'Nada más.' },
];

async function interview(request: { newContext: (o: { baseURL: string }) => Promise<APIRequestContext> }, slug: string, code: string, script: Script) {
  const ctx = await request.newContext({ baseURL: WEB });
  expect((await ctx.post(`/api/participant/c/${slug}/access`, { data: { code } })).ok()).toBe(true);
  let s = await (await ctx.post('/api/participant/interview/start', { data: { language: 'es', acceptNotice: true } })).json();
  const tries: Record<string, number> = {};
  for (let guard = 0; s.question && guard < 80; guard++) {
    const q = s.question;
    const said = script[q.code] ?? (q.type === 'free_text' ? 'Nada que añadir' : q.options[0].label);
    const list = Array.isArray(said) ? said : [said];
    const n = tries[q.code] ?? 0;
    tries[q.code] = n + 1;
    const text = n < list.length ? list[n] : Array.isArray(said) ? list[list.length - 1] : n === 1 ? 'Sí, eso es' : list[0];
    s = await (await ctx.post('/api/participant/interview/answer', { data: { kind: 'text', questionCode: q.code, text } })).json();
  }
  expect(s.state).toBe('completed');
  await ctx.dispose();
}

async function write(page: Page, text: string): Promise<void> {
  const before = await page.getByTestId('chat-message').count();
  await page.getByTestId('chat-text').fill(text);
  await page.getByTestId('chat-send').click();
  await expect.poll(() => page.getByTestId('chat-message').count()).toBeGreaterThan(before);
}

test('QA guide screenshots', async ({ page, browser, playwright }) => {
  test.setTimeout(600_000);
  page.setDefaultTimeout(30_000);
  page.on('dialog', (d) => void d.accept());
  await page.setViewportSize({ width: 1366, height: 860 });

  // ---------- Acceso (as on staging: the link only arrives by email)
  await page.route('**/api/auth/magic-link', (route) => route.fulfill({ json: { ok: true } }));
  await page.goto('/login');
  await shot(page, '01-acceso');
  await page.getByTestId('login-email').fill('tunombre+auditor@gmail.com');
  await page.getByTestId('login-submit').click();
  await expect(page.getByTestId('login-sent')).toBeVisible();
  await shot(page, '02-acceso-enlace-enviado');
  await page.unroute('**/api/auth/magic-link');

  // ---------- Superadmin
  await login(page, SUPERADMIN);
  await page.goto('/admin/audit-entities');
  await page.getByTestId('new-entity').click();
  await page.getByTestId('entity-name').fill('Entidad QA');
  await page.getByTestId('entity-coordinator-email').fill('tunombre+coord@gmail.com');
  await shot(page, '03-superadmin-nueva-entidad');
  await page.keyboard.press('Escape');
  await page.goto('/admin/organizations');
  await page.getByTestId('new-org').click();
  await page.getByTestId('org-name').fill('Organización QA (sintética)');
  await shot(page, '04-superadmin-nueva-organizacion');
  await page.keyboard.press('Escape');
  await page.goto('/admin/config/mail-templates');
  await expect(page.getByTestId('mt-preview')).toBeVisible();
  await shot(page, '05-superadmin-textos-correos');
  // As on staging: Google Workspace SMTP.
  await page.route('**/api/config/settings/mail', (route) => route.fulfill({ json: { item: { provider: 'smtp', host: 'smtp.gmail.com', user: 'info@bumii.ai', hasPassword: true } } }));
  await page.goto('/admin/config/settings');
  await shot(page, '06-superadmin-ajustes-correo', true);
  await page.unroute('**/api/config/settings/mail');
  await logout(page);

  // ---------- Coordinador
  await login(page, COORDINATOR);
  await page.waitForURL(/\/my\/organizations/);
  await page.waitForLoadState('networkidle');
  await shot(page, '07-coordinador-organizaciones');
  await page.goto('/my/auditors');
  await page.waitForLoadState('networkidle');
  await shot(page, '08-coordinador-auditores');
  await logout(page);

  // ---------- Auditor: new audit, sample with errors, sample loaded
  await login(page, AUDITOR, 'ICONTEC');
  await page.waitForURL(/\/my\/organizations/);
  await page.locator('tr', { hasText: ANDINA }).getByRole('link', { name: /nueva auditoría/i }).click();
  await expect(page.getByTestId('cf-organization')).toContainText(ANDINA);
  await page.getByTestId('cf-reference').fill('Auditoría QA');
  await page.getByTestId('cf-start-date').fill(todayBogota());
  await page.getByTestId('cf-scope').fill('60');
  await page.getByTestId('cf-scope').blur();
  await expect(page.getByTestId('cf-minimum')).toHaveText('14');
  await shot(page, '09-auditor-nueva-auditoria', true);
  await page.getByTestId('cf-submit').click();
  await expect(page.getByTestId('campaign-status')).toHaveText('Borrador');
  const id = page.url().split('/').pop()!;
  await page.getByTestId('sample-file').setInputFiles({ name: 'muestra-con-errores.csv', mimeType: 'text/csv', buffer: Buffer.from(BAD_SAMPLE) });
  await expect(page.getByTestId('sample-errors')).toBeVisible();
  await shotOf(page.getByTestId('sample-section'), '10-auditor-muestra-con-errores');
  await page.getByTestId('sample-file').setInputFiles({ name: 'muestra.csv', mimeType: 'text/csv', buffer: Buffer.from(SAMPLE) });
  await expect(page.getByTestId('campaign-status')).toHaveText('Muestra cargada');
  await page.mouse.wheel(0, -10_000);
  await shot(page, '11-auditor-muestra-cargada-aviso');
  await shotOf(page.getByTestId('sample-section'), '12-auditor-muestra-cargada');

  // ---------- Envíos: Guardar
  await shotOf(page.getByTestId('sending-section'), '13-envios-pendientes-guardar');
  await page.getByTestId('sending-save').click();
  await expect(page.getByTestId('sending-confirmed')).toBeVisible();
  await page.request.post(`${API}/api/dev/campaigns/${id}/open-now`);
  await page.reload();
  await expect(page.getByTestId('campaign-status')).toHaveText('En curso');

  // ---------- Participante en el móvil (invitation link)
  const outbox = (await (await page.request.get(`${API}/api/dev/outbox`)).json()).items as { to: string; text: string }[];
  const invitation = [...outbox].reverse().find((m) => m.to === 'ana.qa@andina.example' && /\/i\//.test(m.text))!;
  const link = new URL(invitation.text.match(/https?:\/\/\S+\/i\/[A-Za-z0-9_-]+/)![0]);
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'es-ES', isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const p = await phone.newPage();
  await p.goto(`${WEB}${link.pathname}`);
  await expect(p.getByTestId('start-interview')).toBeVisible();
  await p.waitForTimeout(600);
  await p.screenshot({ path: join(OUT, '14-participante-aviso-previo.png'), fullPage: true });
  await p.getByTestId('start-interview').click();
  await expect(p).toHaveURL(/\/p\/entrevista$/);
  await write(p, 'Sí');
  await write(p, 'Por correo y en reuniones');
  await write(p, '¿Qué es un mánager efr?');
  await p.waitForTimeout(600);
  await p.screenshot({ path: join(OUT, '15-participante-entrevista.png') });
  await phone.close();
  const code = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'es-ES', isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const c = await code.newPage();
  const campaign = (await (await page.request.get(`/api/campaigns/${id}`)).json()).campaign;
  await c.goto(`${WEB}/c/${campaign.slug}`);
  await expect(c.getByTestId('access-code')).toBeVisible();
  await c.waitForTimeout(600);
  await c.screenshot({ path: join(OUT, '16-participante-codigo-en-papel.png') });
  await code.close();

  // Five people with paper codes complete the interview (API).
  const csv = await (await page.request.get(`/api/campaigns/${id}/access-codes?format=csv`)).text();
  const codes = [...csv.matchAll(/\b[A-HJKMNP-Z2-9]{4}-?[A-HJKMNP-Z2-9]{4}\b/g)].map((m) => m[0]);
  for (const [i, script] of PEOPLE.entries()) await interview(playwright.request, campaign.slug, codes[i], script);

  // ---------- Auditor: avance, reenvío, resultados, revisión, respuestas, síntesis
  // As on staging: no «ver enlace» test column (decision 98 is off there).
  await page.route('**/api/campaigns/*/progress', async (route) => {
    const res = await route.fetch();
    route.fulfill({ response: res, json: { ...(await res.json()), testLinks: false } });
  });
  await page.reload();
  await expect(page.getByTestId('progress-completed')).toHaveText('5');
  await shotOf(page.getByTestId('progress-section'), '17-auditor-avance');
  await page.getByTestId('resend-invitations').click();
  await expect(page.getByTestId('resend-history')).toBeVisible();
  await page.request.post(`${API}/api/dev/tick`); // the worker sends it within a minute
  await page.reload();
  await expect(page.getByTestId('resend-history')).toContainText('2 de 2');
  await shotOf(page.getByTestId('sending-section'), '18-envios-reenviar');

  await page.goto(`/campaigns/${id}/results`);
  await expect(page.getByTestId('results-completed')).toBeVisible();
  await shot(page, '19-auditor-resultados');
  await page.goto(`/campaigns/${id}/review`);
  await page.waitForLoadState('networkidle');
  await shot(page, '20-auditor-revision');
  const pending = (await (await page.request.get(`/api/campaigns/${id}/review`)).json()).items as { interviewId: string; questionCode: string }[];
  for (const item of pending) {
    await page.request.put(`/api/campaigns/${id}/review/${item.interviewId}/${item.questionCode}`, { data: { decision: 'codes', optionCodes: ['ALGUNAS_VECES'] } });
  }
  await page.goto(`/campaigns/${id}/responses`);
  await shot(page, '21-auditor-aviso-confidencialidad');
  await page.getByTestId('responses-accept').click();
  await expect(page.getByTestId('responses-comments')).toBeVisible();
  await expect(page.getByTestId('anon-pending')).toHaveCount(0, { timeout: 60_000 });
  await shot(page, '22-auditor-respuestas-individuales');
  await page.goto(`/campaigns/${id}/report`);
  await page.getByTestId('report-generate').click();
  await expect(page.getByTestId('report-text')).toBeVisible({ timeout: 60_000 });
  await shot(page, '23-auditor-sintesis');
  await logout(page);

  // ---------- Panel técnico
  await login(page, SUPERADMIN);
  await page.goto('/admin/technical');
  await expect(page.getByTestId('tech-campaigns')).toBeVisible();
  await shot(page, '24-superadmin-panel-tecnico');
});
