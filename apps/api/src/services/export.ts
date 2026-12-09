/**
 * Excel export of an audit · cambios 5, componente 4 (section 5.6, decision 104). Always in Spanish.
 * Sheets: Resumen · 7.1 Entrevistas · 7.2 Resultados · Por persona · Comentarios · Leyenda.
 * - Every figure comes from `computeResults` (packages/shared): the same numbers as the results screen.
 * - «Por persona»: one row per completed interview with demographics and effective codes, in an order that is not
 *   the order of the interviews; never an email, a file row, a date or an internal id.
 * - Comments go apart, anonymized and without demographics. «Otros, ¿cuál?» texts pass the anonymization rules.
 */
import ExcelJS from 'exceljs';
import { anonymizeByRules, type LocalizedText } from '@smartaudit/shared';
import { Organization, type CampaignDoc } from '../models';
import { DIMENSIONS, campaignResults, individualResponses, reportComments } from './results';

const ORANGE = 'FFFF6600';
const DARK = 'FF333333';
const FONT = { name: 'Arial', size: 10, color: { argb: DARK } };

const es = (t: LocalizedText | undefined) => t?.es ?? '';
const AUDIT_TYPES: Record<string, string> = { inicial: 'Inicial', renovacion: 'Renovación', mantenimiento: 'Mantenimiento' };
const DIMENSION_LABELS: Record<(typeof DIMENSIONS)[number], string> = {
  sex: 'Sexo',
  ageBand: 'Tramo de edad',
  workCenter: 'Centro de trabajo',
  jobType: 'Tipo de puesto',
  seniorityBand: 'Antigüedad',
  area: 'Área',
  shifts: 'Turnos',
  telework: 'Teletrabajo',
  dependents: 'Hijos o dependientes',
  rlpt: 'RLPT',
};
const SEXES = ['Mujer', 'Hombre', 'Otro', 'No indica'] as const;
const AGES = ['<30', '30-40', '41-50', '51-60', '>60'] as const;
const yesNo = (v: boolean) => (v ? 'Sí' : 'No');
const cell = (v: string | boolean | null | undefined) => (v === null || v === undefined ? '' : typeof v === 'boolean' ? yesNo(v) : v);
/** Percentages are stored rounded (one decimal) and shown with the Excel percentage format. */
const pct = (p: number | null) => (p === null ? 'fuera de la base' : p / 100);

function header(row: ExcelJS.Row): void {
  row.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
  row.eachCell((c) => {
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ORANGE } };
  });
  row.height = 20;
}
function title(ws: ExcelJS.Worksheet, text: string): void {
  const row = ws.addRow([text]);
  row.font = { name: 'Arial', size: 14, bold: true, color: { argb: ORANGE } };
  row.height = 22;
}
function footer(ws: ExcelJS.Worksheet): void {
  ws.addRow([]);
  ws.addRow(['SmartAudit efr · powered by Bumii']).font = { name: 'Arial', size: 9, italic: true, color: { argb: 'FF999999' } };
}
function font(ws: ExcelJS.Worksheet): void {
  ws.eachRow((row) => {
    row.eachCell((c) => {
      if (!c.font?.bold && !c.font?.italic) c.font = FONT;
    });
  });
}

export async function exportWorkbook(c: CampaignDoc, now: Date): Promise<{ body: Buffer; filename: string; rows: number }> {
  const [org, results, responses, comments] = await Promise.all([Organization.findById(c.organizationId, { name: 1 }).lean(), campaignResults(c), individualResponses(c), reportComments(c)]);
  const m1 = c.m1Config!;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'SmartAudit efr · powered by Bumii';
  wb.created = now;

  // ---------- Resumen
  const summary = wb.addWorksheet('Resumen');
  title(summary, 'SmartAudit efr · Resultados de la auditoría');
  summary.addRow([]);
  const info: [string, string | number][] = [
    ['Organización', org?.name ?? ''],
    ['Referencia de la auditoría', c.reference ?? ''],
    ['Norma', m1.norm],
    ['Tipo de auditoría', AUDIT_TYPES[m1.auditType] ?? m1.auditType],
    ['Postula o mantiene excelencia', yesNo(m1.excellence)],
    ['Componente de Bienestar', yesNo(m1.wellbeing ?? false)],
    ['Personas en el alcance', m1.scopeSize],
    ['Mínimo de entrevistas completadas', c.sampling?.minimum ?? ''],
    ['Entrevistas completadas', results.completed],
    ['Respuestas pendientes de revisión', results.pendingReview],
    ['Ventana de entrevistas', c.window?.openDate ? `${c.window.openDate} – ${c.window.closeDate}` : ''],
    ['Modalidad', 'Entrevista escrita asistida por IA'],
    ['Versión del cuestionario', results.questionnaireVersion ?? ''],
    ['Generado el', now.toISOString().slice(0, 16).replace('T', ' ') + ' UTC'],
  ];
  for (const [k, v] of info) summary.addRow([k, v]).getCell(1).font = { name: 'Arial', size: 10, bold: true, color: { argb: DARK } };
  summary.addRow([]);
  summary.addRow(['Cómo se calcula', 'Solo cuentan las entrevistas completadas. Los porcentajes se calculan sobre las respuestas válidas (n), sin abstenciones, respuestas sin respuesta válida ni pendientes de revisión, y se redondean a un decimal.']);
  if (results.pendingReview > 0) summary.addRow(['Atención', `Hay ${results.pendingReview} respuestas pendientes de revisión: los resultados pueden cambiar.`]).getCell(2).font = { name: 'Arial', size: 10, bold: true, color: { argb: ORANGE } };
  if (responses.smallGroups.length) {
    summary.addRow(['Riesgo de reidentificación', `Grupos con menos de 3 personas: ${responses.smallGroups.map((g) => `${DIMENSION_LABELS[g.field]} «${g.value}» (${g.count})`).join('; ')}.`]);
  }
  summary.getColumn(1).width = 36;
  summary.getColumn(2).width = 90;
  summary.getColumn(2).alignment = { wrapText: true, vertical: 'top' };
  footer(summary);

  // ---------- 7.1
  const s71 = wb.addWorksheet('7.1 Entrevistas');
  title(s71, '7.1 Entrevistas realizadas');
  s71.addRow([]);
  header(s71.addRow(['Modalidad', 'Entrevistas']));
  s71.addRow(['Entrevista escrita asistida por IA', results.section71.interviews]);
  s71.addRow([]);
  header(s71.addRow(['Sexo / Tramo de edad', ...AGES, 'Total']));
  const d = results.section71.demographics;
  for (const s of SEXES) s71.addRow([s, ...AGES.map((a) => d.sexByAge[s][a]), d.bySex[s]]);
  s71.addRow(['Total', ...AGES.map((a) => d.byAge[a]), d.completed]).font = { name: 'Arial', size: 10, bold: true, color: { argb: DARK } };
  s71.getColumn(1).width = 36;
  for (let i = 2; i <= 7; i++) s71.getColumn(i).width = 12;
  footer(s71);

  // ---------- 7.2
  const s72 = wb.addWorksheet('7.2 Resultados');
  title(s72, '7.2 Resultados por pregunta');
  for (const q of results.questions.filter((x) => x.type !== 'free_text')) {
    s72.addRow([]);
    s72.addRow([`${q.code} · ${es(q.text)}`]).font = { name: 'Arial', size: 11, bold: true, color: { argb: DARK } };
    if (q.answered - q.outsideCondition <= 0) {
      s72.addRow(['No se ha planteado a ninguna persona.']);
      continue;
    }
    header(s72.addRow(['Opción', 'Respuestas', '%']));
    for (const o of q.options) {
      const row = s72.addRow([es(o.label) + (o.excludedFromBase ? ' (fuera de la base)' : ''), o.count, pct(o.percent)]);
      row.getCell(3).numFmt = '0.0%';
    }
    s72.addRow(['n (respuestas válidas)', q.valid]).font = { name: 'Arial', size: 10, bold: true, color: { argb: DARK } };
    s72.addRow(['Abstenciones («Prefiero no responder»)', q.abstentions]);
    if (q.noValidAnswer) s72.addRow(['Sin respuesta válida', q.noValidAnswer]);
    if (q.pendingReview) s72.addRow(['Pendientes de revisión', q.pendingReview]);
    if (q.type === 'multi') s72.addRow(['Pregunta de respuesta múltiple: porcentaje de personas que mencionan cada opción; la suma puede superar el 100 %.']);
    for (const [code, texts] of Object.entries(q.optionTexts)) {
      if (!texts.length) continue;
      const label = es(q.options.find((o) => o.code === code)?.label);
      for (const t of texts) s72.addRow([`${label}: «${anonymizeByRules(t).text}»`]);
    }
  }
  s72.getColumn(1).width = 70;
  s72.getColumn(2).width = 14;
  s72.getColumn(3).width = 14;
  footer(s72);

  // ---------- Por persona
  const people = wb.addWorksheet('Por persona', { views: [{ state: 'frozen', ySplit: 1 }] });
  header(people.addRow(['Nº', ...DIMENSIONS.map((k) => DIMENSION_LABELS[k]), ...responses.questions.map((q) => q.code)]));
  responses.rows.forEach((r, idx) => {
    people.addRow([
      idx + 1,
      ...DIMENSIONS.map((k) => cell(r.demographics[k])),
      ...responses.questions.map((q) => {
        const a = r.answers[q.code];
        if (!a) return '';
        if (a.kind === 'codes') return a.codes.join(', ');
        return { abstention: 'ABSTENCION', no_valid_answer: 'SIN_RESPUESTA_VALIDA', pending: 'PENDIENTE_REVISION' }[a.kind];
      }),
    ]);
  });
  people.getColumn(1).width = 6;
  DIMENSIONS.forEach((_k, i) => (people.getColumn(i + 2).width = 18));
  responses.questions.forEach((_q, i) => (people.getColumn(DIMENSIONS.length + 2 + i).width = 16));
  people.addRow([]);
  people.addRow(['Vacío = pregunta no planteada a esa persona. Códigos en la hoja «Leyenda». Orden de filas aleatorio.']).font = { name: 'Arial', size: 9, italic: true, color: { argb: 'FF999999' } };

  // ---------- Comentarios
  const com = wb.addWorksheet('Comentarios');
  title(com, 'Comentarios abiertos (anonimizados, sin datos demográficos)');
  com.addRow([]);
  header(com.addRow(['Pregunta', 'Comentario']));
  for (const q of comments) for (const t of q.texts) com.addRow([q.code, t]);
  if (!comments.some((q) => q.texts.length)) com.addRow(['', 'No hay comentarios.']);
  com.getColumn(1).width = 10;
  com.getColumn(2).width = 110;
  com.getColumn(2).alignment = { wrapText: true, vertical: 'top' };
  footer(com);

  // ---------- Leyenda
  const legend = wb.addWorksheet('Leyenda');
  header(legend.addRow(['Pregunta', 'Texto', 'Código', 'Opción']));
  for (const q of responses.questions) {
    for (const o of q.options) legend.addRow([q.code, es(q.text), o.code, es(o.label)]);
  }
  for (const [code, label] of [
    ['ABSTENCION', 'Prefiero no responder'],
    ['SIN_RESPUESTA_VALIDA', 'Sin respuesta válida (decisión del auditor)'],
    ['PENDIENTE_REVISION', 'Pendiente de revisión del auditor'],
  ]) legend.addRow(['Todas', '', code, label]);
  legend.getColumn(1).width = 10;
  legend.getColumn(2).width = 70;
  legend.getColumn(3).width = 32;
  legend.getColumn(4).width = 40;
  footer(legend);

  for (const ws of wb.worksheets) font(ws);
  const body = Buffer.from(await wb.xlsx.writeBuffer());
  const base = (c.reference || c.slug).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'auditoria';
  return { body, filename: `smartaudit-${base}-resultados.xlsx`, rows: responses.rows.length };
}
