/**
 * Cambios 5 · componentes 4, 5, 6 y 9: Excel export, anonymization of comments, synthesis 7.3 and the technical
 * panel. Synthetic interviews answered through the API with the mock AI (recorded, to inspect what is sent).
 */
import ExcelJS from 'exceljs';
import { MockLlmProvider, RecordingLlmProvider } from '@smartaudit/llm';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SEED_USERS } from '../../../seed/seed-lib';
import { AuditLog, Campaign, Interview, LlmUsageRecord } from '../src/models';
import { sessionFor, startTestEnv, type TestEnv } from './helpers';
import { firstOption, invitationTokens, openWindow, participant, runInterview, sampleCsv, scheduledCampaign, type Persona } from './phase2-helpers';

let env: TestEnv;
let llm: RecordingLlmProvider;
let auditor: string;
let coordinator: string;
let otherEntityAuditor: string;
let superadmin: string;
let superBumii: string;
let id: string;

const NAMED = 'Me llamo Laura Martín y mi jefe Pedro me ayuda mucho; mi móvil es 600 123 456.';
const withComment =
  (comment: string, answers: Record<string, string> = {}): Persona =>
  (q) =>
    q.type === 'free_text' ? { kind: 'text', text: q.code === 'P10' ? comment : 'Nada que añadir.' } : { kind: 'text', text: answers[q.code] ?? q.options[0].label };

const get = (path: string, cookie = auditor) => request(env.app).get(`/api/campaigns/${id}${path}`).set('Cookie', cookie);
const comments = async () => (await get('/comments').expect(200)).body as { questions: { code: string; comments: { ref: string; original: string; anonymized: string | null; method: string | null }[] }[]; pendingAnonymization: number };
const p10 = async () => (await comments()).questions.find((q) => q.code === 'P10')!.comments;

beforeAll(async () => {
  llm = new RecordingLlmProvider(new MockLlmProvider());
  env = await startTestEnv({ llm });
  auditor = await sessionFor(env, SEED_USERS.auditorMulti, env.entities.CO);
  coordinator = await sessionFor(env, SEED_USERS.coordinatorCO, env.entities.CO);
  otherEntityAuditor = await sessionFor(env, SEED_USERS.auditorES, env.entities.ES);
  superadmin = await sessionFor(env, SEED_USERS.superFundacion);
  superBumii = await sessionFor(env, SEED_USERS.superBumii);
  id = await scheduledCampaign(env, auditor, sampleCsv(4, 'c5', 0), { auditType: 'renovacion', excellence: true, wellbeing: false, interviewStartDate: '2026-11-16', scopeSize: 60, reference: 'Auditoría Cambios 5' });
  await openWindow(env, id);
  const tokens = invitationTokens(env);
  const run = async (n: number, persona: Persona) => runInterview((await participant(env, tokens.get(`c500${n}@demo.example`)!)).agent, persona);
  await run(1, withComment(NAMED));
  await run(2, withComment('Más flexibilidad en verano', { P1: 'depende' }));
  await run(3, firstOption);
  // Background anonymization at completion (fire and forget): wait for it.
  for (let i = 0; i < 50 && (await comments()).pendingAnonymization > 0; i++) await new Promise((r) => setTimeout(r, 50));
}, 120_000);
afterAll(() => env?.stop());

describe('anonymization of comments (componente 5)', () => {
  it('comments are anonymized when the interview is completed: rules first, then the AI, checked', async () => {
    const list = await p10();
    const named = list.find((c) => c.original === NAMED)!;
    expect(named).toMatchObject({ anonymized: 'Me llamo [nombre] y mi jefe [nombre] me ayuda mucho; mi móvil es [teléfono].', method: 'ai' });
    expect(named.ref).toMatch(/^[a-f0-9]{24}$/);
    expect((await comments()).pendingAnonymization).toBe(0);
    // The AI received the text already passed through the rules: never the phone number or the names after a cue.
    const sent = llm.calls.filter((c) => c.method === 'anonymizeComment').map((c) => JSON.stringify(c.payload));
    expect(sent.join()).not.toMatch(/600 123 456|Laura|Pedro/);
  });

  it('the auditor corrects a comment; running it again for all keeps the correction', async () => {
    const named = (await p10()).find((c) => c.original === NAMED)!;
    await request(env.app).put(`/api/campaigns/${id}/comments/${named.ref}`).set('Cookie', auditor).send({ text: 'Mi responsable me ayuda mucho.' }).expect(200);
    const again = (await request(env.app).post(`/api/campaigns/${id}/comments/anonymize?all=true`).set('Cookie', auditor).expect(200)).body;
    // Three P10 comments (Bienestar is off), one corrected by the auditor: two processed again.
    expect(again).toMatchObject({ processed: 2, pendingAnonymization: 0 });
    expect((await p10()).find((c) => c.original === NAMED)).toMatchObject({ anonymized: 'Mi responsable me ayuda mucho.', method: 'edited' });
    expect(await AuditLog.exists({ action: 'responses.comments.edit', resourceId: id })).toBeTruthy();
    expect(await AuditLog.exists({ action: 'responses.comments.anonymize', resourceId: id })).toBeTruthy();
  });

  it('invalid or unknown references, the coordinator and other entities are refused', async () => {
    await request(env.app).put(`/api/campaigns/${id}/comments/${'a'.repeat(24)}`).set('Cookie', auditor).send({ text: 'x' }).expect(404);
    await request(env.app).put(`/api/campaigns/${id}/comments/nope`).set('Cookie', auditor).send({ text: 'x' }).expect(404);
    await request(env.app).put(`/api/campaigns/${id}/comments/${'a'.repeat(24)}`).set('Cookie', auditor).send({ text: '' }).expect(400);
    await request(env.app).post(`/api/campaigns/${id}/comments/anonymize`).set('Cookie', coordinator).expect(403);
    await request(env.app).post(`/api/campaigns/${id}/comments/anonymize`).set('Cookie', otherEntityAuditor).expect(404);
  });
});

describe('Excel export (componente 4)', () => {
  it('summary, 7.1, 7.2, one row per person with codes, anonymized comments apart and a legend; logged', async () => {
    const res = await get('/export/xlsx').buffer(true).parse((r, cb) => {
      const chunks: Buffer[] = [];
      r.on('data', (c: Buffer) => chunks.push(c));
      r.on('end', () => cb(null, Buffer.concat(chunks)));
    }).expect(200);
    expect(res.headers['content-disposition']).toBe('attachment; filename="smartaudit-Auditoria-Cambios-5-resultados.xlsx"');
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(res.body as unknown as ArrayBuffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual(['Resumen', '7.1 Entrevistas', '7.2 Resultados', 'Por persona', 'Comentarios', 'Leyenda']);
    const values = (name: string) => Array.from(wb.getWorksheet(name)!.getSheetValues()).map((r) => (Array.isArray(r) ? r.slice(1).map((v) => (v ?? '') as unknown) : []));
    const flat = (name: string) => JSON.stringify(values(name));

    expect(flat('Resumen')).toContain('["Entrevistas completadas",3]');
    expect(flat('Resumen')).toContain('["Respuestas pendientes de revisión",1]');
    expect(flat('Resumen')).toContain('powered by Bumii');
    expect(flat('7.1 Entrevistas')).toContain('["Entrevista escrita asistida por IA",3]');
    // P1: two «Sí» over two valid answers, one pending review.
    const s72 = values('7.2 Resultados');
    const p1 = s72.findIndex((r) => String(r[0]).startsWith('P1 · '));
    expect(s72[p1 + 2]).toEqual(['Sí', 2, 1]);
    expect(s72.slice(p1, p1 + 10).map((r) => r[0])).toContain('Pendientes de revisión');

    const people = values('Por persona').filter((r) => r.length);
    expect(people[0].slice(0, 3)).toEqual(['Nº', 'Sexo', 'Tramo de edad']);
    expect(people[0]).toContain('P7.1');
    expect(people[0]).not.toContain('P10');
    expect(people.filter((r) => typeof r[0] === 'number')).toHaveLength(3);
    expect(flat('Por persona')).toContain('PENDIENTE_REVISION');

    expect(flat('Comentarios')).toContain('Mi responsable me ayuda mucho.');
    expect(flat('Comentarios')).not.toContain('Laura');
    expect(flat('Leyenda')).toContain('["P1","¿Conoce o ha oído hablar');
    for (const w of wb.worksheets) expect(flat(w.name)).not.toMatch(/@demo\.example|600 123 456/);
    expect(await AuditLog.exists({ action: 'report.export', resourceId: id, 'meta.format': 'xlsx', 'meta.rows': 3 })).toBeTruthy();
  });

  it('the coordinator cannot export; another audit entity does not see the audit', async () => {
    await get('/export/xlsx', coordinator).expect(403);
    await get('/export/xlsx', otherEntityAuditor).expect(404);
    await get('/export/xlsx', superadmin).expect(200);
  });
});

describe('synthesis 7.3 (componente 6)', () => {
  it('cannot be written while answers are pending review', async () => {
    const state = (await get('/report').expect(200)).body;
    expect(state).toMatchObject({ report: null, history: [], blockedBy: 'PENDING_REVIEW', pendingReview: 1, campaignStatus: 'en_curso' });
    const r = await request(env.app).post(`/api/campaigns/${id}/report/synthesis`).set('Cookie', auditor).expect(409);
    expect(r.body.error.code).toBe('PENDING_REVIEW');
  });

  it('the AI writes it from the tables and the anonymized comments only; «pendiente de contraste»', async () => {
    const item = (await get('/review').expect(200)).body.items[0];
    await request(env.app).put(`/api/campaigns/${id}/review/${item.interviewId}/${item.questionCode}`).set('Cookie', auditor).send({ decision: 'codes', optionCodes: ['NO'] }).expect(200);
    const state = (await request(env.app).post(`/api/campaigns/${id}/report/synthesis`).set('Cookie', auditor).expect(201)).body;
    expect(state.blockedBy).toBeNull();
    expect(state.report).toMatchObject({ version: 1, status: 'pending_contrast', outdated: false, figureIssues: [], model: 'mock-1', promptVersion: 'report-v1', comments: 3 });
    expect(state.report.text).toContain('Se han realizado 3 entrevistas');
    expect(state.report.versions).toHaveLength(1);
    const sent = JSON.stringify(llm.calls.filter((c) => c.method === 'summarize').map((c) => c.payload));
    expect(sent).toContain('Mi responsable me ayuda mucho.');
    expect(sent).not.toMatch(/Laura|@demo|Mujer|Hombre|workCenter|ageBand|interviewId/);
    expect(await AuditLog.exists({ action: 'report.synthesis.generate', resourceId: id, 'meta.version': 1 })).toBeTruthy();
  });

  it('the auditor edits (every version kept), figures not in the tables are flagged, and approves', async () => {
    const edited = (await request(env.app).put(`/api/campaigns/${id}/report/synthesis`).set('Cookie', auditor).send({ text: 'El 66,7 % conoce el modelo y un 80 % lo valora.' }).expect(200)).body;
    expect(edited.report).toMatchObject({ text: 'El 66,7 % conoce el modelo y un 80 % lo valora.', figureIssues: ['80'], status: 'pending_contrast' });
    expect(edited.report.versions.map((v: { kind: string; by: string | null }) => [v.kind, v.by])).toEqual([['ai', null], ['edit', SEED_USERS.auditorMulti]]);
    // Saving the same text again adds nothing.
    await request(env.app).put(`/api/campaigns/${id}/report/synthesis`).set('Cookie', auditor).send({ text: 'El 66,7 % conoce el modelo y un 80 % lo valora.' }).expect(200);
    const approved = (await request(env.app).post(`/api/campaigns/${id}/report/approve`).set('Cookie', auditor).expect(200)).body;
    expect(approved.report).toMatchObject({ status: 'approved', approvedBy: SEED_USERS.auditorMulti, approvedAt: expect.any(String) });
    expect(approved.report.versions).toHaveLength(2);
    // A new edit needs a new approval.
    const again = (await request(env.app).put(`/api/campaigns/${id}/report/synthesis`).set('Cookie', auditor).send({ text: 'El 66,7 % conoce el modelo.' }).expect(200)).body;
    expect(again.report).toMatchObject({ status: 'pending_contrast', approvedAt: null, figureIssues: [] });
  });

  it('if the tables change afterwards it is outdated and cannot be approved until written again', async () => {
    const item = (await get('/review?state=reviewed').expect(200)).body.items[0];
    await request(env.app).put(`/api/campaigns/${id}/review/${item.interviewId}/${item.questionCode}`).set('Cookie', auditor).send({ decision: 'codes', optionCodes: ['SI'] }).expect(200);
    expect((await get('/report').expect(200)).body.report.outdated).toBe(true);
    expect((await request(env.app).post(`/api/campaigns/${id}/report/approve`).set('Cookie', auditor).expect(409)).body.error.code).toBe('SYNTHESIS_OUTDATED');
    const v2 = (await request(env.app).post(`/api/campaigns/${id}/report/synthesis`).set('Cookie', superadmin).expect(201)).body;
    expect(v2.report).toMatchObject({ version: 2, outdated: false });
    expect(v2.history.map((h: { version: number; approved: boolean }) => [h.version, h.approved])).toEqual([[2, false], [1, false]]);
    await request(env.app).post(`/api/campaigns/${id}/report/approve`).set('Cookie', superadmin).expect(200);
  });

  it('the coordinator, other entities and a generated report are refused', async () => {
    await get('/report', coordinator).expect(403);
    await get('/report', otherEntityAuditor).expect(404);
    await request(env.app).post(`/api/campaigns/${id}/report/synthesis`).set('Cookie', coordinator).expect(403);
    const empty = await scheduledCampaign(env, auditor, sampleCsv(2, 'empty', 0), { interviewStartDate: '2026-11-16' });
    expect((await request(env.app).get(`/api/campaigns/${empty}/report`).set('Cookie', auditor).expect(200)).body.blockedBy).toBe('NO_COMPLETED_INTERVIEWS');
    expect((await request(env.app).post(`/api/campaigns/${empty}/report/synthesis`).set('Cookie', auditor).expect(409)).body.error.code).toBe('NO_COMPLETED_INTERVIEWS');
    expect((await request(env.app).put(`/api/campaigns/${empty}/report/synthesis`).set('Cookie', auditor).send({ text: 'x' }).expect(409)).body.error.code).toBe('NO_SYNTHESIS');
    expect((await request(env.app).post(`/api/campaigns/${empty}/report/approve`).set('Cookie', auditor).expect(409)).body.error.code).toBe('NO_SYNTHESIS');
    await Campaign.updateOne({ _id: id }, { $set: { status: 'informe_generado' } });
    expect((await get('/report').expect(200)).body.blockedBy).toBe('REPORT_ALREADY_GENERATED');
    for (const [method, path] of [['post', '/report/synthesis'], ['post', '/report/approve'], ['post', '/comments/anonymize']] as const) {
      expect((await request(env.app)[method](`/api/campaigns/${id}${path}`).set('Cookie', auditor).expect(409)).body.error.code).toBe('REPORT_ALREADY_GENERATED');
    }
    await request(env.app).put(`/api/campaigns/${id}/report/synthesis`).set('Cookie', auditor).send({ text: 'x' }).expect(409);
    await request(env.app).put(`/api/campaigns/${id}/comments/${'a'.repeat(24)}`).set('Cookie', auditor).send({ text: 'x' }).expect(409);
    await Campaign.updateOne({ _id: id }, { $set: { status: 'en_curso' } });
  });

  it('an AI failure is reported, not stored', async () => {
    const original = llm.summarize.bind(llm);
    llm.summarize = async () => {
      throw new Error('boom');
    };
    expect((await request(env.app).post(`/api/campaigns/${id}/report/synthesis`).set('Cookie', auditor).expect(422)).body.error.code).toBe('SYNTHESIS_FAILED');
    llm.summarize = async (input) => ({ ...(await original(input)), text: '  ' });
    await request(env.app).post(`/api/campaigns/${id}/report/synthesis`).set('Cookie', auditor).expect(422);
    llm.summarize = original;
    expect((await get('/report').expect(200)).body.report.version).toBe(2);
    expect(await LlmUsageRecord.exists({ campaignId: id, kind: 'summarize', ok: false })).toBeTruthy();
  });
});

describe('technical panel (componente 9)', () => {
  it('superadmins see completion, duration, follow-ups, review rate and AI usage per audit; no content', async () => {
    const panel = (await request(env.app).get('/api/technical/panel').set('Cookie', superadmin).expect(200)).body;
    expect(panel).toMatchObject({ provider: 'mock', estimatedTokens: true, pricing: { inputPerMillion: 0.3, outputPerMillion: 2.5, currency: 'USD' } });
    const row = panel.campaigns.find((c: { id: string }) => c.id === id);
    expect(row).toMatchObject({ reference: 'Auditoría Cambios 5', status: 'en_curso', auditEntityName: expect.any(String) });
    expect(row.metrics).toMatchObject({ invited: 4, started: 3, completed: 3, completionRate: 100, sentToReview: 1, pendingReview: 0 });
    expect(row.metrics.followUps.total).toBeGreaterThanOrEqual(2);
    expect(row.metrics.followUps.byReason.ambiguous).toBeGreaterThanOrEqual(2);
    expect(row.metrics.llm.calls).toBeGreaterThan(10);
    expect(row.metrics.llm.byKind).toMatchObject({ classify: expect.any(Number), anonymize: expect.any(Number), summarize: 4 });
    expect(row.metrics.llm.failed).toBeGreaterThanOrEqual(1);
    expect(row.metrics.llm.cost).toBeGreaterThan(0);
    expect(panel.total.completed).toBeGreaterThanOrEqual(3);
    expect(JSON.stringify(panel)).not.toMatch(/@demo|Laura|Mi responsable/);
    // Usage records hold no content.
    const usage = await LlmUsageRecord.findOne({ campaignId: id }).lean();
    expect(Object.keys(usage!).sort()).toEqual(['__v', '_id', 'at', 'campaignId', 'estimated', 'inputTokens', 'kind', 'model', 'ok', 'outputTokens', 'provider']);
    // Follow-ups keep their reason.
    const i = await Interview.findOne({ campaignId: id, 'messages.kind': 'clarification' }).lean();
    expect(i!.messages.find((m) => m.kind === 'clarification')!.reason).toBe('ambiguous');
    expect(await AuditLog.exists({ action: 'technical.panel.view' })).toBeTruthy();
  });

  it('auditors and coordinators cannot see it; only SUPERADMIN_BUMII changes the prices', async () => {
    await request(env.app).get('/api/technical/panel').set('Cookie', auditor).expect(403);
    await request(env.app).get('/api/technical/panel').set('Cookie', coordinator).expect(403);
    const pricing = { inputPerMillion: 1, outputPerMillion: 4, currency: 'EUR' };
    await request(env.app).put('/api/config/settings').set('Cookie', superadmin).send({ llmPricing: pricing }).expect(403);
    await request(env.app).put('/api/config/settings').set('Cookie', superBumii).send({ llmPricing: pricing }).expect(200);
    expect((await request(env.app).get('/api/technical/panel').set('Cookie', superBumii).expect(200)).body.pricing).toEqual(pricing);
  });
});
