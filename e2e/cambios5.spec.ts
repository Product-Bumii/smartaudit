/**
 * Cambios 5 · componentes 4, 5, 6 y 9, end to end: three people answer (one writes a comment with names and a
 * phone number); the auditor downloads the Excel, sees the comment anonymized and corrects it, generates the 7.3
 * synthesis with the AI, edits it and approves it; a superadmin opens the technical panel.
 */
import { expect, test, type APIRequestContext } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { login } from './helpers';

const API = process.env.E2E_API_URL ?? 'http://localhost:3000';
const WEB = process.env.E2E_BASE_URL ?? 'http://localhost:4200';
const SAMPLES = join(__dirname, '../seed/samples');
const AUDITOR = 'auditor2@auditoria.example';
const SUPERADMIN = 'superadmin.bumii@bumii.example';
const run = Date.now().toString(36);
const NAMED = 'Me llamo Laura Martín y mi jefe Pedro me ayuda mucho; mi móvil es 600 123 456.';

async function answer(request: { newContext: (o: { baseURL: string }) => Promise<APIRequestContext> }, path: string, comment = 'Todo bien, gracias.') {
  const ctx = await request.newContext({ baseURL: WEB });
  await ctx.post(`/api${path.replace('/i/', '/participant/i/')}`);
  let s = await (await ctx.post('/api/participant/interview/start', { data: { language: 'es', acceptNotice: true } })).json();
  for (let n = 0; s.question && n < 60; n++) {
    const q = s.question;
    const text = q.type === 'free_text' ? comment : q.options[0].label;
    s = await (await ctx.post('/api/participant/interview/answer', { data: { kind: 'text', questionCode: q.code, text } })).json();
  }
  await ctx.dispose();
}

test('cambios 5: Excel, anonymized comments, synthesis 7.3 and technical panel', async ({ page, playwright, browser }) => {
  test.setTimeout(240_000);
  await login(page, AUDITOR);
  const options = await (await page.request.get('/api/campaigns/options')).json();
  const today = new Date().toISOString().slice(0, 10);
  const created = await page.request.post('/api/campaigns', {
    data: { organizationId: options.organizations[0].id, reference: `Cambios 5 ${run}`, norm: '1000-1', auditType: 'inicial', excellence: false, interviewStartDate: today, scopeSize: 40, languages: ['es'] },
  });
  const id = (await created.json()).campaign.id;
  await page.request.post(`/api/campaigns/${id}/sample`, {
    multipart: { file: { name: 'muestra.csv', mimeType: 'text/csv', buffer: readFileSync(join(SAMPLES, 'muestra-valida-30.csv')) } },
  });
  await page.request.post(`${API}/api/dev/campaigns/${id}/open-now`);
  const outbox = (await (await page.request.get(`${API}/api/dev/outbox`)).json()).items as { to: string; text: string }[];
  const link = (to: string) => new URL([...outbox].reverse().find((m) => m.to === to && /\/i\//.test(m.text))!.text.match(/https?:\/\/\S+\/i\/[A-Za-z0-9_-]+/)![0]).pathname;
  await answer(playwright.request, link('persona001@andina.example'), NAMED);
  await answer(playwright.request, link('persona002@andina.example'));
  await answer(playwright.request, link('persona003@andina.example'));

  // Componente 4: Excel from the results page.
  await page.goto(`/campaigns/${id}/results`);
  await expect(page.getByTestId('results-completed')).toHaveText('3');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-excel').click()]);
  expect(download.suggestedFilename()).toBe(`smartaudit-Cambios-5-${run}-resultados.xlsx`);

  // Componente 5: the comment is anonymized; the auditor corrects it.
  await page.goto(`/campaigns/${id}/responses`);
  await page.getByTestId('responses-accept').click();
  const named = page.getByTestId('comment').filter({ hasText: 'Me llamo [nombre]' });
  await expect(named).toBeVisible();
  await expect(named.getByTestId('comment-anonymized')).toHaveText(/Me llamo \[nombre\] y mi jefe \[nombre\] me ayuda mucho; mi móvil es \[teléfono\]\./);
  await expect(page.getByTestId('anon-bar')).toContainText('Todos anonimizados');
  await named.getByTestId('comment-edit').click();
  await page.getByTestId('comment-draft').fill('Mi responsable me ayuda mucho.');
  await page.getByTestId('comment-save').click();
  await expect(page.getByTestId('comment').filter({ hasText: 'Mi responsable me ayuda mucho.' }).getByTestId('comment-method')).toHaveText('Corregido por el auditor');

  // Componente 6: synthesis, edit with a figure that is not in the tables, fix it and approve.
  await page.goto(`/campaigns/${id}/report`);
  await page.getByTestId('report-generate').click();
  await expect(page.getByTestId('report-status')).toHaveText('Pendiente de contraste');
  await expect(page.getByTestId('report-text')).toHaveValue(/Se han realizado 3 entrevistas/);
  await page.getByTestId('report-text').fill('Conocimiento del modelo efr: el 100 % de las personas lo conoce (n = 3). Un 45 % pide más difusión.');
  await page.getByTestId('report-save').click();
  await expect(page.getByTestId('report-figures')).toContainText('45');
  await page.getByTestId('report-text').fill('Conocimiento del modelo efr: el 100 % de las personas lo conoce (n = 3).');
  await page.getByTestId('report-save').click();
  await expect(page.getByTestId('report-figures')).toHaveCount(0);
  await page.getByTestId('report-approve').click();
  await expect(page.getByTestId('report-status')).toHaveText('Aprobada');
  await page.getByTestId('report-versions').locator('summary').click();
  await expect(page.getByTestId('report-versions')).toContainText('Texto original de la IA');

  // Componente 9: technical panel (superadmins only).
  const admin = await (await browser.newContext({ baseURL: WEB, locale: 'es-ES' })).newPage();
  await login(admin, SUPERADMIN);
  await admin.goto('/admin/technical');
  await expect(admin.getByTestId('tech-total')).toBeVisible();
  await expect(admin.getByTestId('tech-row').filter({ hasText: `Cambios 5 ${run}` })).toBeVisible();
  await expect(admin.getByTestId('tech-estimated')).toBeVisible();
});
