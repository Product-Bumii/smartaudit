/**
 * Screenshots of «Cambios 5» (Fase 3), one folder per component under docs/presentacion/cambios-5/:
 *   04-exportacion-excel · 05-anonimizacion · 06-sintesis-ia · 09-panel-tecnico
 * each with `img/` and an `informe.md` that explains the captures.
 *
 * Synthetic data only. Works locally (`npm run dev:local` + `npm start -w apps/web`, mock AI; the audit is opened
 * with the development route) and on staging (`E2E_BASE_URL=https://efr-staging.bumii.ai`, Gemini; the audit opens
 * by itself on the start date). Eight people with paper codes answer through the participant API.
 *   npm run screenshots -- cambios5
 */
import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import ExcelJS from 'exceljs';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { login, logout } from '../helpers';

const ROOT = join(__dirname, '../..');
const DOCS = join(ROOT, 'docs/presentacion/cambios-5');
const AUDITOR = 'auditor1@auditoria.example'; // ICONTEC, organization in Bogotá
const SUPERADMIN = 'superadmin.bumii@bumii.example';
const WEB = process.env.E2E_BASE_URL ?? 'http://localhost:4200';
const LOCAL = !process.env.E2E_BASE_URL;
const API = process.env.E2E_API_URL ?? 'http://localhost:3000';

const dir = (component: string) => {
  const d = join(DOCS, component, 'img');
  mkdirSync(d, { recursive: true });
  return d;
};
const EXCEL = dir('04-exportacion-excel');
const ANON = dir('05-anonimizacion');
const SYNTH = dir('06-sintesis-ia');
const TECH = dir('09-panel-tecnico');

// Snackbars («Síntesis generada», «Guardado»…) would cover the content.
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
const todayBogota = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date());

const SAMPLE = [
  ['Mujer', '30-40', 'Sede central', 'Técnico/a'],
  ['Hombre', '41-50', 'Sede central', 'Técnico/a'],
  ['Mujer', '<30', 'Planta norte', 'Operario/a'],
  ['Hombre', '51-60', 'Planta norte', 'Operario/a'],
  ['Mujer', '41-50', 'Sede central', 'Administrativo/a'],
  ['Mujer', '30-40', 'Planta norte', 'Técnico/a'],
  ['Hombre', '30-40', 'Sede central', 'Operario/a'],
  ['Mujer', '>60', 'Sede central', 'Técnico/a'],
];
const sampleCsv = () => Buffer.from(['correo,sexo,tramo_edad,centro_trabajo,tipo_puesto', ...SAMPLE.map((r) => ['SIN_CORREO', ...r].join(','))].join('\n'));

/** What each synthetic person writes; the P10 comments carry the identifying details the anonymization removes. */
type Script = Record<string, string | string[]>;
const PEOPLE: Script[] = [
  { P2: 'Por la intranet y por correo', P4: 'Por encima', P5: 'Siempre', P6: 'Positiva', P7: 'Algunas veces', 'P7.1': 'Con tiempo libre', P8: 'Ha habido un gran avance', P9: 'Sí', P11: 'De acuerdo', P12: 'De acuerdo', P13: 'De acuerdo', P14: 'El horario flexible y poder teletrabajar', P15: 'Más pausas durante la jornada', P10: 'Me llamo Laura Martín y mi jefe Pedro Gómez siempre me deja salir antes para recoger a mis hijos. Si necesitáis algo, mi móvil es 600 123 456.' },
  { P2: 'En las reuniones', 'P3.1': 'No', 'P3.2': 'No', P4: 'En la media', P5: 'Algunas veces', P6: 'Neutra', P7: 'Nunca', P8: 'Un avance moderado', P9: 'No', P11: 'Ni de acuerdo ni en desacuerdo', P12: 'De acuerdo', P13: 'En desacuerdo', P14: 'La jornada intensiva de verano', P15: 'Formación sobre gestión del estrés', P10: 'Más flexibilidad horaria en verano, por favor.' },
  { P2: 'Por correo', 'P3.2': 'No', P4: 'Por encima', P5: 'Siempre', P6: 'Positiva', P7: 'Siempre', 'P7.1': 'Me lo pagan con dinero', P8: 'Un avance moderado', P9: 'Sí', P11: 'De acuerdo', P12: 'Ni de acuerdo ni en desacuerdo', P13: 'De acuerdo', P14: 'El seguro médico', P15: 'Revisar las cargas de trabajo', P10: 'La Sra. Ruiz de Recursos Humanos nos explicó muy bien el catálogo de medidas.' },
  { P1: 'No', P2: 'Por ningún medio, no me han informado', 'P3.1': 'No lo sé', 'P3.2': 'No lo sé', 'P3.3': 'No', P4: 'Por debajo', P5: 'Nunca', P6: 'Negativa', P7: 'Siempre', 'P7.1': 'No', P8: 'Nada', P9: 'No', P11: 'En desacuerdo', P12: 'En desacuerdo', P13: 'En desacuerdo', P14: 'Ninguna en especial', P15: 'Escuchar más a la plantilla', P10: 'Mi compañera Ana y yo hacemos muchas horas extra en el cierre de mes y no se compensan.' },
  { P2: 'Por correo y de boca a boca', 'P3.2': 'Sí', P4: 'Por encima', P5: 'Siempre', P6: 'Positiva', P7: 'Nunca', P8: 'No lo sé', P9: 'Sí', P11: 'De acuerdo', P12: 'De acuerdo', P13: 'De acuerdo', P14: 'Las actividades deportivas', P15: 'Más actividades de ese tipo', P10: 'Escribidme a jorge.perez@andina.example si queréis más detalles; el teletrabajo me ha cambiado la vida.' },
  // Unclear on purpose in P5: «depende» three times → review.
  { P2: 'En reuniones', 'P3.2': 'No', P4: 'En la media', P5: ['depende', 'depende', 'depende'], P6: 'Positiva', P7: 'Nunca', P8: 'Ha habido un gran avance', P9: 'Sí', P11: 'De acuerdo', P12: 'De acuerdo', P13: 'Ni de acuerdo ni en desacuerdo', P14: 'La flexibilidad', P15: 'Nada en particular', P10: 'Echo en falta información sobre el canal de comunicación con la Fundación.' },
  { P2: 'Por correo', 'P3.1': 'No', 'P3.2': 'No', 'P3.3': 'No', P4: 'En la media', P5: 'Algunas veces', P6: 'Neutra', P7: 'Algunas veces', 'P7.1': 'Con tiempo libre', P8: 'No lo sé', P9: 'No', P11: 'De acuerdo', P12: 'Ni de acuerdo ni en desacuerdo', P13: 'De acuerdo', P14: 'Los horarios', P15: 'Más comunicación interna', P10: 'Todo bien, gracias.' },
  { P2: 'Por la intranet', 'P3.2': 'Sí', P4: 'Por encima', P5: 'Siempre', P6: 'Positiva', P7: 'Nunca', P8: 'Ha habido un gran avance', P9: 'Sí', P11: 'De acuerdo', P12: 'De acuerdo', P13: 'De acuerdo', P14: 'El teletrabajo dos días a la semana', P15: 'Nada más', P10: 'Nada más que añadir.' },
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
    const res = await ctx.post('/api/participant/interview/answer', { data: { kind: 'text', questionCode: q.code, text } });
    expect(res.ok(), await res.text()).toBe(true);
    s = await res.json();
  }
  expect(s.state).toBe('completed');
  await ctx.dispose();
}

/** The Excel sheets, drawn as HTML tables in the efr style (a picture of the file for the presentation). */
async function sheetPictures(page: Page, file: Buffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(file as unknown as ArrayBuffer);
  const esc = (v: unknown) => String(v ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
  const value = (c: ExcelJS.Cell) => (typeof c.value === 'number' && c.numFmt === '0.0%' ? `${(c.value * 100).toFixed(1).replace('.', ',')} %` : c.value);
  const pics: { name: string; file: string; maxRows: number }[] = [
    { name: 'Resumen', file: '02-excel-resumen', maxRows: 40 },
    { name: '7.1 Entrevistas', file: '03-excel-7-1', maxRows: 40 },
    { name: '7.2 Resultados', file: '04-excel-7-2', maxRows: 34 },
    { name: 'Por persona', file: '05-excel-por-persona', maxRows: 40 },
    { name: 'Comentarios', file: '06-excel-comentarios', maxRows: 40 },
    { name: 'Leyenda', file: '07-excel-leyenda', maxRows: 22 },
  ];
  for (const p of pics) {
    const ws = wb.getWorksheet(p.name)!;
    const rows: string[] = [];
    ws.eachRow({ includeEmpty: true }, (row, n) => {
      if (n > p.maxRows) return;
      const fill = (row.getCell(1).fill as { fgColor?: { argb?: string } } | undefined)?.fgColor?.argb;
      const cls = fill === 'FFFF6600' ? 'h' : row.getCell(1).font?.size === 14 ? 't' : row.getCell(1).font?.bold ? 'b' : '';
      const width = Math.max(ws.columnCount, 1);
      const values = Array.from({ length: width }, (_, i) => value(row.getCell(i + 1)));
      // A note alone in the first cell overflows to the right in Excel: draw it across the row.
      const alone = width > 2 && values.slice(1).every((v) => v === null || v === undefined || v === '') && String(values[0] ?? '').length > 30;
      const cells = alone ? `<td colspan="${width}">${esc(values[0])}</td>` : values.map((v) => `<td>${esc(v)}</td>`).join('');
      rows.push(`<tr class="${cls}"><th>${n}</th>${cells}</tr>`);
    });
    const tabs = wb.worksheets.map((w) => `<span class="${w.name === p.name ? 'on' : ''}">${esc(w.name)}</span>`).join('');
    await page.setContent(`<html><head><style>
      body{margin:0;font:12px Arial,sans-serif;color:#333;background:#fff}
      .bar{background:#1d6f42;color:#fff;padding:6px 12px;font-weight:700}
      table{border-collapse:collapse;margin:0}
      td,th{border:1px solid #d9d9d9;padding:4px 8px;max-width:620px;white-space:pre-wrap;vertical-align:top}
      th{background:#f3f3f3;color:#777;font-weight:400;min-width:24px}
      tr.h td{background:#ff6600;color:#fff;font-weight:700}
      tr.t td:first-of-type{color:#ff6600;font-size:16px;font-weight:700}
      tr.b td:first-of-type{font-weight:700}
      .tabs{display:flex;gap:2px;padding:6px 8px;background:#f3f3f3;border-top:1px solid #d9d9d9}
      .tabs span{padding:4px 10px;background:#e7e7e7}.tabs span.on{background:#fff;color:#1d6f42;font-weight:700;border-bottom:2px solid #1d6f42}
    </style></head><body><div class="bar">${esc(`smartaudit-…-resultados.xlsx · ${p.name}`)}</div><table>${rows.join('')}</table><div class="tabs">${tabs}</div></body></html>`);
    await page.locator('body').screenshot({ path: join(EXCEL, `${p.file}.png`) });
  }
}

test('cambios 5 presentation screenshots', async ({ page, playwright, browser }) => {
  test.setTimeout(900_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  page.setDefaultTimeout(30_000);

  // ---------- Setup: renewal with excellence and Bienestar, 8 people with paper codes.
  await login(page, AUDITOR, 'ICONTEC');
  await page.waitForURL((u) => !u.pathname.startsWith('/auth') && !u.pathname.startsWith('/login'));
  const options = await (await page.request.get('/api/campaigns/options')).json();
  const org = options.organizations.find((o: { name: string }) => o.name.startsWith('Andina')) ?? options.organizations[0];
  const created = await page.request.post('/api/campaigns', {
    data: { organizationId: org.id, reference: 'Renovación 2026 · informe', norm: '1000-1', auditType: 'renovacion', excellence: true, wellbeing: true, interviewStartDate: todayBogota(), scopeSize: 120, languages: ['es'] },
  });
  expect(created.ok()).toBe(true);
  const id = (await created.json()).campaign.id as string;
  expect((await page.request.post(`/api/campaigns/${id}/sample`, { multipart: { file: { name: 'muestra.csv', mimeType: 'text/csv', buffer: sampleCsv() } } })).ok()).toBe(true);
  if (LOCAL) await page.request.post(`${API}/api/dev/campaigns/${id}/open-now`);
  await expect
    .poll(async () => (await (await page.request.get(`/api/campaigns/${id}`)).json()).campaign.status, { timeout: 150_000, intervals: [2000, 5000] })
    .toBe('en_curso');
  const csv = await (await page.request.get(`/api/campaigns/${id}/access-codes?format=csv`)).text();
  const codes = [...csv.matchAll(/\b[A-HJKMNP-Z2-9]{4}-?[A-HJKMNP-Z2-9]{4}\b/g)].map((m) => m[0]);
  const slug = csv.match(/\/c\/([a-z2-9]{10})/)?.[1] ?? (await (await page.request.get(`/api/campaigns/${id}`)).json()).campaign.slug;
  for (const [i, script] of PEOPLE.entries()) await interview(playwright.request, slug, codes[i], script);

  // ================= 06 · Síntesis: blocked while answers are pending review
  await page.goto(`/campaigns/${id}`);
  await expect(page.getByTestId('open-report')).toBeVisible();
  await shotOf(page.getByTestId('results-section'), SYNTH, '01-ficha-boton-sintesis');
  await page.getByTestId('open-report').click();
  await expect(page.getByTestId('report-blocked')).toBeVisible();
  await shot(page, SYNTH, '02-sintesis-bloqueada-por-revision');

  // Decide the doubtful answers (the review screen was presented in cambios 4).
  const pending = (await (await page.request.get(`/api/campaigns/${id}/review`)).json()).items as { interviewId: string; questionCode: string; options: { code: string }[] }[];
  for (const item of pending) {
    const decision = item.questionCode === 'P5' ? { decision: 'codes', optionCodes: ['ALGUNAS_VECES'], note: 'Depende del momento' } : { decision: 'no_valid_answer' };
    expect((await page.request.put(`/api/campaigns/${id}/review/${item.interviewId}/${item.questionCode}`, { data: decision })).ok()).toBe(true);
  }

  // ================= 04 · Excel
  await page.goto(`/campaigns/${id}/results`);
  await expect(page.getByTestId('download-excel')).toBeVisible();
  await page.waitForTimeout(400);
  await page.locator('.page-header').screenshot({ path: join(EXCEL, '01-resultados-boton-excel.png') });
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('download-excel').click()]);
  const xlsx = await (await page.request.get(`/api/campaigns/${id}/export/xlsx`)).body();
  expect(download.suggestedFilename()).toMatch(/\.xlsx$/);
  const sheets = await browser.newPage({ viewport: { width: 1300, height: 800 } });
  await sheetPictures(sheets, xlsx);
  await sheets.close();

  // ================= 05 · Anonimización
  await page.goto(`/campaigns/${id}/responses`);
  await page.getByTestId('responses-accept').click();
  const comments = page.getByTestId('responses-comments');
  await expect(comments).toBeVisible();
  await expect(page.getByTestId('anon-pending')).toHaveCount(0, { timeout: 60_000 });
  const p10 = comments.locator('h3', { hasText: 'P10' });
  await p10.scrollIntoViewIfNeeded();
  await shotOf(page.getByTestId('anon-bar'), ANON, '01-barra-anonimizacion');
  const p10List = p10.locator('xpath=following-sibling::ul[1]');
  await shotOf(p10List, ANON, '02-comentarios-p10-anonimizados');
  const laura = page.getByTestId('comment').filter({ hasText: 'mi jefe [nombre]' }).first();
  await laura.locator('details').evaluate((d) => d.setAttribute('open', ''));
  await shotOf(laura, ANON, '03-comentario-con-original');
  const ana = page.getByTestId('comment').filter({ hasText: 'Mi compañera [nombre]' }).first();
  await ana.getByTestId('comment-edit').click();
  await page.getByTestId('comment-draft').fill('[nombre] y yo hacemos muchas horas extra en el cierre de mes y no se compensan.');
  await shotOf(page.getByTestId('comment').filter({ has: page.getByTestId('comment-draft') }), ANON, '04-corregir-comentario');
  await page.getByTestId('comment-save').click();
  const corrected = page.getByTestId('comment').filter({ hasText: 'Corregido por el auditor' }).first();
  await expect(corrected).toBeVisible();
  await shotOf(corrected, ANON, '05-comentario-corregido');

  // ================= 06 · Síntesis: generate, check figures, approve, versions, outdated
  await page.goto(`/campaigns/${id}/report`);
  await expect(page.getByTestId('report-generate')).toBeEnabled();
  await shot(page, SYNTH, '03-sintesis-sin-generar');
  await page.getByTestId('report-generate').click();
  await expect(page.getByTestId('report-status')).toHaveText('Pendiente de contraste', { timeout: 90_000 });
  await shot(page, SYNTH, '04-sintesis-generada-pendiente-de-contraste', true);
  const text = await page.getByTestId('report-text').inputValue();
  await page.getByTestId('report-text').fill(`${text}\n\nUn 45 % de la plantilla pide más difusión del canal con la Fundación.`);
  await page.getByTestId('report-save').click();
  await expect(page.getByTestId('report-figures')).toBeVisible();
  await page.getByTestId('report-text').evaluate((t) => (t.scrollTop = t.scrollHeight));
  await shotOf(page.getByTestId('report-card'), SYNTH, '05-sintesis-cifra-que-no-esta-en-las-tablas');
  await page.getByTestId('report-text').fill(`${text}\n\nVarias personas piden más difusión del canal de comunicación con la Fundación.`);
  await page.getByTestId('report-save').click();
  await expect(page.getByTestId('report-figures')).toHaveCount(0);
  await page.getByTestId('report-approve').click();
  await expect(page.getByTestId('report-status')).toHaveText('Aprobada');
  await page.mouse.wheel(0, -10_000);
  await shot(page, SYNTH, '06-sintesis-aprobada');
  await page.getByTestId('report-versions').evaluate((d) => d.setAttribute('open', ''));
  await shotOf(page.getByTestId('report-versions'), SYNTH, '07-sintesis-versiones');
  // A late change in a review makes it outdated.
  const reviewed = (await (await page.request.get(`/api/campaigns/${id}/review?state=reviewed`)).json()).items as { interviewId: string; questionCode: string }[];
  const p5 = reviewed.find((x) => x.questionCode === 'P5') ?? reviewed[0];
  await page.request.put(`/api/campaigns/${id}/review/${p5.interviewId}/${p5.questionCode}`, { data: { decision: 'codes', optionCodes: ['SIEMPRE'] } });
  await page.reload();
  await expect(page.getByTestId('report-outdated')).toBeVisible();
  await shotOf(page.getByTestId('report-card').locator('.head').locator('xpath=..'), SYNTH, '08-sintesis-desactualizada');
  await logout(page);

  // ================= 09 · Panel técnico
  const admin = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  admin.setDefaultTimeout(30_000);
  await login(admin, SUPERADMIN);
  await admin.goto('/admin/technical');
  await expect(admin.getByTestId('tech-total')).toBeVisible();
  await shot(admin, TECH, '01-panel-tecnico');
  await shotOf(admin.getByTestId('tech-total'), TECH, '02-panel-totales-y-criterios');
  await shotOf(admin.getByTestId('tech-campaigns'), TECH, '03-panel-por-auditoria');
  await shotOf(admin.getByTestId('tech-pricing'), TECH, '04-panel-precios');
  await admin.locator('nav.side').screenshot({ path: join(TECH, '05-menu-panel-tecnico.png') });
});
