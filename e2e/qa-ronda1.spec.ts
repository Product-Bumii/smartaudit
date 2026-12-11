/**
 * Corrections from the QA round on staging (phases 2 and 3, December 2026). One test per point of
 * `docs/qa/pruebas-manuales.md` that failed or was improved.
 */
import { expect, test, type Cookie, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { login } from './helpers';

const API = process.env.E2E_API_URL ?? 'http://localhost:3000';
const SAMPLES = join(__dirname, '../seed/samples');
const run = Date.now().toString(36);

/** One magic link per account for the whole file: the sign-in rate limit is per email. */
const sessions = new Map<string, Cookie[]>();
async function signIn(page: Page, email: string, org?: string): Promise<void> {
  const key = `${email}|${org ?? ''}`;
  const cookies = sessions.get(key);
  if (cookies) {
    await page.context().addCookies(cookies);
    return;
  }
  await login(page, email, org);
  await page.waitForURL((url) => !url.pathname.startsWith('/auth') && !url.pathname.startsWith('/login'));
  await expect(page.getByTestId('user-info')).toBeVisible();
  sessions.set(key, await page.context().cookies());
}

/** An open audit (sample saved, window opened by the dev helper) led by `auditor`; returns its id. */
async function openAudit(page: Page, auditor: string, reference: string, sample = 'muestra-valida-30.csv'): Promise<string> {
  await signIn(page, auditor);
  const options = await (await page.request.get('/api/campaigns/options')).json();
  const today = new Date().toISOString().slice(0, 10);
  const created = await page.request.post('/api/campaigns', {
    data: { organizationId: options.organizations[0].id, reference: `${reference} ${run}`, norm: '1000-1', auditType: 'inicial', excellence: false, interviewStartDate: today, scopeSize: 40, languages: ['es'] },
  });
  const id = (await created.json()).campaign.id as string;
  const upload = await page.request.post(`/api/campaigns/${id}/sample`, {
    multipart: { file: { name: 'muestra.csv', mimeType: 'text/csv', buffer: readFileSync(join(SAMPLES, sample)) } },
  });
  expect(upload.ok()).toBe(true);
  expect((await page.request.post(`/api/campaigns/${id}/sending/confirm`)).ok()).toBe(true);
  expect((await page.request.post(`${API}/api/dev/campaigns/${id}/open-now`)).ok()).toBe(true);
  return id;
}

test('6.9 · a wrong paper code stays on the page, keeps the internal session, and a good one reaches the interview', async ({ page }) => {
  const id = await openAudit(page, 'auditor2@auditoria.example', 'QA 6.9');
  const codesCsv = await (await page.request.get(`/api/campaigns/${id}/access-codes?format=csv`)).text();
  const [, code, , , link] = codesCsv.replace('﻿', '').trim().split('\r\n')[1].split(',');

  // Same browser as the auditor (as the tester did): a wrong code must not send anyone to the login.
  await page.goto(new URL(link).pathname);
  await expect(page.getByTestId('participant-languages')).toHaveCount(0); // only Spanish is approved
  await page.getByTestId('access-code').fill('ZZZZZZZZ');
  await page.getByTestId('access-submit').click();
  await expect(page.getByTestId('access-error')).toHaveText('El código no es válido. Revísalo o pide uno nuevo a tu auditor.');
  await expect(page).toHaveURL(/\/c\/[a-z2-9]{10}$/);
  expect((await page.request.get('/api/auth/me')).status()).toBe(200);

  // The good code: notice, then the interview.
  await page.getByTestId('access-code').fill(code);
  await page.getByTestId('access-submit').click();
  await expect(page.getByTestId('code-ok')).toBeVisible();
  await page.getByTestId('start-interview').click();
  await expect(page).toHaveURL(/\/p\/entrevista$/);
  await expect(page.getByTestId('chat-answer')).toHaveAttribute('data-question', 'P1');
});

test('6.1 · one language selector with the audit languages switches the notice', async ({ page }) => {
  const id = await openAudit(page, 'auditor2@auditoria.example', 'QA 6.1');
  const codesCsv = await (await page.request.get(`/api/campaigns/${id}/access-codes?format=csv`)).text();
  const [, code, , , link] = codesCsv.replace('﻿', '').trim().split('\r\n')[1].split(',');

  // Only Spanish is approved in the seed: pretend the Fundación approved English too.
  const withEnglish = async (route: import('@playwright/test').Route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, json: { ...(await res.json()), offeredLanguages: ['es', 'en'] } });
  };
  await page.route('**/api/participant/c/*', withEnglish);
  await page.route('**/api/participant/c/*/access', withEnglish);

  await page.goto(new URL(link).pathname);
  const selector = page.getByTestId('participant-languages');
  await expect(selector.getByRole('button')).toHaveCount(2);
  await selector.getByRole('button', { name: 'Inglés' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('enter your code');
  await page.getByTestId('access-code').fill(code);
  await page.getByTestId('access-submit').click();
  await expect(page.getByRole('heading', { name: 'before you start' })).toBeVisible();
  await selector.getByRole('button', { name: 'Spanish' }).click(); // names follow the page language
  await expect(page.getByRole('heading', { name: 'antes de empezar' })).toBeVisible();
});

test('8.2 · an auditor pasting the address of someone else\'s audit gets «no tienes acceso» and no data', async ({ page, browser }) => {
  const id = await openAudit(page, 'auditor2@auditoria.example', 'QA 8.2');
  const other = await browser.newContext({ locale: 'es-ES' });
  const p = await other.newPage();
  await signIn(p, 'auditor1@auditoria.example', 'AENOR'); // same audit entity, not this organization
  for (const path of [`/campaigns/${id}`, `/campaigns/${id}/results`, `/campaigns/${id}/report`]) {
    await p.goto(path);
    await expect(p.getByTestId('no-access')).toContainText('No tienes acceso a esta auditoría');
    await expect(p.getByTestId('campaign-status')).toHaveCount(0);
    await expect(p.getByText(`QA 8.2 ${run}`)).toHaveCount(0);
  }
  await other.close();
});

test('2.3 · organizations can be opened for editing and deactivated from the list', async ({ page }) => {
  await signIn(page, 'superadmin.bumii@bumii.example');
  await page.goto('/admin/organizations');
  const row = page.locator('[data-testid="org-table"] tbody tr').first();
  const name = (await row.locator('a.strong').textContent())!.trim();
  await row.getByRole('button', { name: 'Desactivar' }).click();
  await expect(row.locator('.chip')).toHaveText('Inactivo');
  await row.getByRole('button', { name: 'Activar' }).click();
  await expect(row.locator('.chip')).toHaveText('Activo');
  await row.getByRole('link', { name: 'Editar' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
});

test('9.3 · «restaurar el texto original» loads it in the editor and only «Guardar» saves it', async ({ page }) => {
  page.on('dialog', (d) => void d.accept());
  await signIn(page, 'superadmin.fundacion@masfamilia.example');
  await page.goto('/admin/config/mail-templates');
  await page.getByTestId('mt-key-reminder').click();
  const subject = page.getByTestId('mt-subject');
  const original = await subject.inputValue();
  await subject.fill(`${original} (editado QA)`);
  await page.getByTestId('mt-save').click();
  await expect(page.getByTestId('mt-status')).toContainText(/editado/i);

  await page.getByTestId('mt-restore').click();
  await expect(subject).toHaveValue(original);
  await expect(page.getByTestId('mt-unsaved')).toContainText('Texto original cargado en el editor');
  await expect(page.getByTestId('mt-status')).toContainText(/editado/i); // nothing saved yet
  await expect(page.getByTestId('mt-restore')).toHaveCount(0);
  await page.getByTestId('mt-save').click();
  await expect(page.getByText('Texto original restaurado y guardado')).toBeVisible();
  await expect(page.getByTestId('mt-status')).toContainText(/original/i);
});

test('5.4 · adding people while running: the whole file again with one more, and the new one waits for «Guardar»', async ({ page }) => {
  page.on('dialog', (d) => void d.accept());
  const id = await openAudit(page, 'auditor2@auditoria.example', 'QA 5.4');
  await page.goto(`/campaigns/${id}`);
  await expect(page.getByTestId('campaign-status')).toHaveText('En curso');
  await expect(page.getByTestId('append-hint')).toBeVisible();
  const lines = readFileSync(join(SAMPLES, 'muestra-valida-30.csv'), 'utf8').replace('﻿', '').trim().split(/\r?\n/);

  // The same file with the SIN_CORREO rows: nothing loaded, and each of those rows says why.
  await page.getByTestId('sample-file').setInputFiles({ name: 'muestra-p9.csv', mimeType: 'text/csv', buffer: Buffer.from([...lines, `qa.p9.${run}@andina.example,Mujer,30-40,Sede central,Técnico/a`].join('\n')) });
  await expect(page.getByTestId('sample-errors-summary')).toHaveText('5 errores en 5 filas. No se ha cargado nada: corrige el archivo y vuelve a subirlo.');
  await expect(page.getByTestId('sample-errors')).toContainText('sube un archivo solo con las personas nuevas');
  await expect(page.getByTestId('campaign-sample-size')).toHaveText('30');

  // Without them: only the new person is added.
  const withEmail = lines.filter((l) => !l.startsWith('SIN_CORREO'));
  await page.getByTestId('sample-file').setInputFiles({ name: 'muestra-p9.csv', mimeType: 'text/csv', buffer: Buffer.from([...withEmail, `qa.p9.${run}@andina.example,Mujer,30-40,Sede central,Técnico/a`].join('\n')) });
  await expect(page.getByTestId('sample-upload-result')).toContainText('1 persona nueva añadida · 25 ya estaban en la muestra');
  await expect(page.getByTestId('campaign-sample-size')).toHaveText('31');

  // No invitation until «Guardar».
  const sentTo = async () => ((await (await page.request.get(`${API}/api/dev/outbox`)).json()).items as { to: string }[]).filter((m) => m.to === `qa.p9.${run}@andina.example`).length;
  await page.request.post(`${API}/api/dev/tick`);
  expect(await sentTo()).toBe(0);
  await page.getByTestId('sending-save').click();
  await expect(page.getByTestId('sending-confirmed')).toBeVisible();
  await page.request.post(`${API}/api/dev/tick`);
  await expect.poll(sentTo).toBe(1);
});

test('4.3 · sample errors: summary, value found and how to fix it', async ({ page }) => {
  await signIn(page, 'auditor2@auditoria.example');
  const options = await (await page.request.get('/api/campaigns/options')).json();
  const created = await page.request.post('/api/campaigns', {
    data: { organizationId: options.organizations[0].id, reference: `QA 4.3 ${run}`, norm: '1000-1', auditType: 'inicial', excellence: false, interviewStartDate: '2027-03-03', scopeSize: 40, languages: ['es'] },
  });
  await page.goto(`/campaigns/${(await created.json()).campaign.id}`);
  await page.getByTestId('sample-file').setInputFiles(join(SAMPLES, 'muestra-invalida-errores-fila.csv'));
  await expect(page.getByTestId('sample-errors-summary')).toHaveText('6 errores en 6 filas. No se ha cargado nada: corrige el archivo y vuelve a subirlo.');
  const first = page.getByTestId('sample-errors').locator('tbody tr').first();
  await expect(first).toContainText('correo-malo@');
  await expect(first).toContainText('Corrige el correo o escribe SIN_CORREO');
});
