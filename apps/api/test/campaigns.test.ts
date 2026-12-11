import ExcelJS from 'exceljs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SEED_USERS } from '../../../seed/seed-lib';
import { AuditLog, Campaign, ParticipantContact, Respondent } from '../src/models';
import { closeIfMaximumReached } from '../src/services/campaigns';
import { runScheduler } from '../src/services/scheduler';
import { campaignInput, sessionFor, startTestEnv, type TestEnv } from './helpers';

const SAMPLES = join(__dirname, '../../../seed/samples');
const sample = (name: string) => readFileSync(join(SAMPLES, name));

let env: TestEnv;
let auditor: string;
beforeAll(async () => {
  env = await startTestEnv();
  auditor = await sessionFor(env, SEED_USERS.auditorMulti, env.entities.CO);
});
afterAll(() => env?.stop());

const binaryParser = (res: request.Response, cb: (err: Error | null, body: Buffer) => void) => {
  const chunks: Buffer[] = [];
  res.on('data', (c: Buffer) => chunks.push(c));
  res.on('end', () => cb(null, Buffer.concat(chunks)));
};

describe('campaign creation and derived values', () => {
  it('computes minimum, window (Monday to Friday, Bogotá time) and activated questions', async () => {
    const res = await request(env.app).post('/api/campaigns').set('Cookie', auditor).send(campaignInput()).expect(201);
    const c = res.body.campaign;
    expect(c.status).toBe('borrador');
    expect(c.sampling).toMatchObject({ tableVersion: 1, scopeSize: 120, bracket: { min: 91, max: 150 }, minimum: 20, maximum: 20 });
    expect(c.m1Config).toMatchObject({ interviewStartDate: '2026-11-25', maxCompleted: null });
    expect(c.window).toMatchObject({
      openDate: '2026-11-25',
      closeDate: '2026-12-08',
      opensAt: '2026-11-25T14:00:00.000Z',
      closesAt: '2026-12-09T04:59:59.999Z',
    });
    expect(c.window.businessDays).toContain('2026-12-08'); // holidays are not taken into account
    expect(c.window.reminders.map((r: { date: string }) => r.date)).toEqual(['2026-11-30', '2026-12-04']);
    const states = Object.fromEntries(c.activatedQuestions.map((q: { code: string; state: string }) => [q.code, q.state]));
    expect(states).toMatchObject({ P1: 'active', 'P7.1': 'conditional', P8: 'inactive', P9: 'inactive', P10: 'active' });
    // Only approved languages are offered to participants.
    expect(c.questionnaire).toEqual({ version: 1, offeredLanguages: ['es'] });
    expect(c.slug).toMatch(/^[a-z2-9]{10}$/);
    expect(await AuditLog.exists({ action: 'campaign.create', resourceId: c.id })).toBeTruthy();
  });

  it('activates P8 for renewal and P9 for excellence', async () => {
    const res = await request(env.app).post('/api/campaigns/preview').set('Cookie', auditor).send(campaignInput({ auditType: 'renovacion', excellence: true })).expect(200);
    const states = Object.fromEntries(res.body.questions.map((q: { code: string; state: string }) => [q.code, q.state]));
    expect(states.P8).toBe('active');
    expect(states.P9).toBe('active');
    expect(res.body.problems).toEqual([]);
  });

  it('requires the auditor figure (91–143) above 16.000 people', async () => {
    const res = await request(env.app).post('/api/campaigns').set('Cookie', auditor).send(campaignInput({ scopeSize: 20000 })).expect(422);
    expect(res.body.error.details.problems[0]).toMatchObject({ code: 'AUDITOR_MINIMUM_REQUIRED', details: { min: 91, max: 143 } });
    const bad = await request(env.app).post('/api/campaigns').set('Cookie', auditor).send(campaignInput({ scopeSize: 20000, auditorMinimum: 150 })).expect(422);
    expect(bad.body.error.details.problems[0].code).toBe('CHOICE_OUT_OF_RANGE');
    const ok = await request(env.app).post('/api/campaigns').set('Cookie', auditor).send(campaignInput({ scopeSize: 20000, auditorMinimum: 100 })).expect(201);
    expect(ok.body.campaign.sampling).toMatchObject({ minimum: 100, auditorChosen: true, requiresAuditorChoice: true });
  });

  it('validates norm, interview start date and languages; Catalan is not accepted', async () => {
    const res = await request(env.app).post('/api/campaigns').set('Cookie', auditor).send(campaignInput({ norm: '3000', interviewStartDate: '2026-02-30', languages: ['en'] })).expect(422);
    expect(res.body.error.details.problems.map((p: { code: string }) => p.code)).toEqual(['INVALID_NORM', 'NO_APPROVED_LANGUAGE_SELECTED', 'INVALID_START_DATE']);
    await request(env.app).post('/api/campaigns').set('Cookie', auditor).send(campaignInput({ languages: ['es', 'ca'] })).expect(400);
  });

  it('a start date on a weekend opens the window the next business day, with a warning', async () => {
    const res = await request(env.app).post('/api/campaigns/preview').set('Cookie', auditor).send(campaignInput({ interviewStartDate: '2026-11-28' })).expect(200);
    expect(res.body.window.openDate).toBe('2026-11-30');
    expect(res.body.windowWarnings).toContain('START_NOT_BUSINESS_DAY');
  });

  it('maximum of completed interviews: defaults to the minimum, may be raised up to the minimum + 50 % (F+f)', async () => {
    const preview = await request(env.app).post('/api/campaigns/preview').set('Cookie', auditor).send(campaignInput({ maxCompleted: 30 })).expect(200);
    expect(preview.body.maximum).toEqual({ ok: true, maximum: 30, auditorChosen: true, ceiling: 30 });
    const low = await request(env.app).post('/api/campaigns').set('Cookie', auditor).send(campaignInput({ maxCompleted: 19 })).expect(422);
    expect(low.body.error.details.problems[0]).toMatchObject({ code: 'MAXIMUM_BELOW_MINIMUM', details: { minimum: 20 } });
    const over = await request(env.app).post('/api/campaigns').set('Cookie', auditor).send(campaignInput({ maxCompleted: 31 })).expect(422);
    expect(over.body.error.details.problems[0]).toMatchObject({ code: 'MAXIMUM_ABOVE_LIMIT', details: { minimum: 20, ceiling: 30, percent: 50 } });
    const high = await request(env.app).post('/api/campaigns').set('Cookie', auditor).send(campaignInput({ maxCompleted: 121 })).expect(422);
    expect(high.body.error.details.problems[0].code).toBe('MAXIMUM_ABOVE_SCOPE');
    const ok = await request(env.app).post('/api/campaigns').set('Cookie', auditor).send(campaignInput({ maxCompleted: 25 })).expect(201);
    expect(ok.body.campaign.m1Config.maxCompleted).toBe(25);
    expect(ok.body.campaign.sampling.maximum).toBe(25);
  });

  it('the percentage over the minimum is a setting that superadmins change without redeploying', async () => {
    const superadmin = await sessionFor(env, SEED_USERS.superFundacion);
    await request(env.app).put('/api/config/settings').set('Cookie', superadmin).send({ maximumOverMinimumPercent: 100 }).expect(200);
    const preview = await request(env.app).post('/api/campaigns/preview').set('Cookie', auditor).send(campaignInput({ maxCompleted: 40 })).expect(200);
    expect(preview.body.maximum).toEqual({ ok: true, maximum: 40, auditorChosen: true, ceiling: 40 });
    await request(env.app).put('/api/config/settings').set('Cookie', superadmin).send({ maximumOverMinimumPercent: 50 }).expect(200);
    expect((await request(env.app).get('/api/config/settings').set('Cookie', superadmin).expect(200)).body.item.maximumOverMinimumPercent).toBe(50);
    await request(env.app).put('/api/config/settings').set('Cookie', superadmin).send({ maximumOverMinimumPercent: -1 }).expect(400);
  });

  it('provides form options', async () => {
    const res = await request(env.app).get('/api/campaigns/options').set('Cookie', auditor).expect(200);
    expect(res.body.norms).toEqual(['1000-1', '1000-2']);
    expect(res.body.languages).toEqual([
      { lang: 'es', approved: true },
      { lang: 'en', approved: false },
      { lang: 'pt', approved: false },
      { lang: 'fr', approved: false },
    ]);
  });
});

describe('sample template, upload and validation', () => {
  let campaignId: string;
  beforeAll(async () => {
    const res = await request(env.app).post('/api/campaigns').set('Cookie', auditor).send(campaignInput()).expect(201);
    campaignId = res.body.campaign.id;
  });

  it('downloads the template as xlsx and csv', async () => {
    const x = await request(env.app).get('/api/campaigns/sample-template?format=xlsx').set('Cookie', auditor).buffer().parse(binaryParser).expect(200);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(x.body);
    expect(wb.worksheets.map((w) => w.name)).toEqual(['muestra', 'instrucciones']);
    expect(wb.worksheets[0].getRow(1).getCell(1).text).toBe('correo');
    // Text format everywhere: Excel must not turn «6-10» or «2-5» into dates.
    const ws = wb.worksheets[0];
    expect(ws.getCell('F2').text).toBe('2-5');
    for (const ref of ['A3', 'C3', 'F3', 'F5001', 'K40']) expect(ws.getCell(ref).numFmt).toBe('@');
    expect(ws.getCell('F3').dataValidation).toMatchObject({ type: 'list' });
    const c = await request(env.app).get('/api/campaigns/sample-template?format=csv').set('Cookie', auditor).expect(200);
    expect(c.text.replace('﻿', '').split('\r\n')[0]).toBe('correo,sexo,tramo_edad,centro_trabajo,tipo_puesto,tramo_antiguedad,area,turnos,teletrabajo,hijos_o_dependientes,rlpt');
  });

  it('rejects a file with row errors and loads nothing', async () => {
    const res = await request(env.app)
      .post(`/api/campaigns/${campaignId}/sample`)
      .set('Cookie', auditor)
      .attach('file', sample('muestra-invalida-errores-fila.csv'), 'muestra-invalida-errores-fila.csv')
      .expect(422);
    expect(res.body.error.code).toBe('SAMPLE_INVALID');
    const codes = res.body.error.details.errors.map((e: { row: number; code: string }) => `${e.row}:${e.code}`);
    expect(codes).toEqual(['3:INVALID_EMAIL', '5:DUPLICATE_EMAIL', '6:INVALID_VALUE', '7:INVALID_VALUE', '8:REQUIRED', '9:INVALID_VALUE']);
    expect(await Respondent.countDocuments({ campaignId })).toBe(0);
    expect((await Campaign.findById(campaignId).lean())!.status).toBe('borrador');
  });

  it('rejects prohibited columns', async () => {
    const res = await request(env.app)
      .post(`/api/campaigns/${campaignId}/sample`)
      .set('Cookie', auditor)
      .attach('file', sample('muestra-invalida-columnas-prohibidas.csv'), 'x.csv')
      .expect(422);
    expect(res.body.error.details.errors.filter((e: { code: string }) => e.code === 'FORBIDDEN_COLUMN').map((e: { column: string }) => e.column)).toEqual(['nombre', 'dni', 'salario']);
  });

  it('rejects unsupported files', async () => {
    await request(env.app).post(`/api/campaigns/${campaignId}/sample`).set('Cookie', auditor).attach('file', Buffer.from('x'), 'a.pdf').expect(400);
    await request(env.app).post(`/api/campaigns/${campaignId}/sample`).set('Cookie', auditor).attach('file', Buffer.from('x'), 'a.xlsx').expect(400);
    await request(env.app).post(`/api/campaigns/${campaignId}/sample`).set('Cookie', auditor).expect(400);
  });

  it('loads a valid CSV, generates tokens and codes and moves to muestra_cargada', async () => {
    const res = await request(env.app)
      .post(`/api/campaigns/${campaignId}/sample`)
      .set('Cookie', auditor)
      .attach('file', sample('muestra-valida-30.csv'), 'muestra-valida-30.csv')
      .expect(200);
    expect(res.body.stats).toEqual({ total: 30, withEmail: 25, noEmail: 5, alreadyInSample: 0 });
    expect(res.body.campaign.status).toBe('muestra_cargada');
    expect(res.body.campaign.sampleSize).toBe(30);
    expect(res.body.campaign.statusHistory.map((h: { to: string }) => h.to)).toEqual(['borrador', 'muestra_cargada']);
    expect(await ParticipantContact.countDocuments({ campaignId, invitationTokenHash: { $type: 'string' } })).toBe(25);
    expect(await ParticipantContact.countDocuments({ campaignId, accessCodeHash: { $type: 'string' } })).toBe(5);
    expect(await Respondent.countDocuments({ campaignId, status: 'pending' })).toBe(30);
  });

  it('summarizes the sample with distinct values and alerts', async () => {
    const res = await request(env.app).get(`/api/campaigns/${campaignId}/sample/summary`).set('Cookie', auditor).expect(200);
    expect(res.body).toMatchObject({ total: 30, withEmail: 25, noEmail: 5, minimum: 20, alerts: [] });
    expect(res.body.distinctValues.workCenter).toEqual([
      { value: 'Oficina sur', count: 10 },
      { value: 'Planta norte', count: 10 },
      { value: 'Sede central', count: 10 },
    ]);
    expect(res.body.distribution.sex.find((s: { value: string }) => s.value === 'Mujer').count).toBe(10);
    expect(JSON.stringify(res.body)).not.toMatch(/@/);
  });

  it('replaces the sample with an xlsx while muestra_cargada and alerts below the minimum', async () => {
    const res = await request(env.app)
      .post(`/api/campaigns/${campaignId}/sample?mode=replace`)
      .set('Cookie', auditor)
      .attach('file', sample('muestra-valida-30.xlsx'), 'muestra-valida-30.xlsx')
      .expect(200);
    expect(res.body.campaign.sampleSize).toBe(30);
    expect(await Respondent.countDocuments({ campaignId })).toBe(30);

    await request(env.app).post(`/api/campaigns/${campaignId}/sample`).set('Cookie', auditor).attach('file', sample('muestra-valida-pequena-12.csv'), 'p.csv').expect(200);
    const summary = await request(env.app).get(`/api/campaigns/${campaignId}/sample/summary`).set('Cookie', auditor).expect(200);
    expect(summary.body.alerts).toEqual(['SAMPLE_BELOW_MINIMUM']);
    expect(await ParticipantContact.countDocuments({ campaignId })).toBe(12);

    // Back to the 30-person sample for the next tests.
    await request(env.app).post(`/api/campaigns/${campaignId}/sample`).set('Cookie', auditor).attach('file', sample('muestra-valida-30.csv'), 'm.csv').expect(200);
  });

  it('recovers bands that Excel turned into dates in templates downloaded before the fix', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('muestra');
    ws.addRow(['correo', 'sexo', 'tramo_edad', 'centro_trabajo', 'tipo_puesto', 'tramo_antiguedad']);
    ws.addRow(['fecha1@demo.example', 'Mujer', '30-40', 'Sede', 'Técnico/a', new Date(Date.UTC(2026, 9, 6))]); // 6-oct
    ws.addRow(['fecha2@demo.example', 'Hombre', '41-50', 'Sede', 'Técnico/a', new Date(Date.UTC(2026, 4, 2))]); // 2-may
    ws.addRow(['fecha3@demo.example', 'Mujer', '<30', 'Sede', 'Técnico/a', '>10']);
    const ok = await request(env.app)
      .post(`/api/campaigns/${campaignId}/sample?mode=replace`)
      .set('Cookie', auditor)
      .attach('file', Buffer.from(await wb.xlsx.writeBuffer()), 'antigua.xlsx')
      .expect(200);
    expect(ok.body.campaign.sampleSize).toBe(3);
    expect((await Respondent.find({ campaignId }).lean()).map((r) => r.demographics?.seniorityBand).sort()).toEqual(['2-5', '6-10', '>10']);
    // A date that cannot be a band is reported as a value out of category.
    ws.getCell('F4').value = new Date(Date.UTC(2026, 2, 3));
    const bad = await request(env.app)
      .post(`/api/campaigns/${campaignId}/sample?mode=replace`)
      .set('Cookie', auditor)
      .attach('file', Buffer.from(await wb.xlsx.writeBuffer()), 'antigua.xlsx')
      .expect(422);
    expect(bad.body.error.details.errors).toEqual([expect.objectContaining({ row: 4, column: 'tramo_antiguedad', code: 'INVALID_VALUE' })]);
    await request(env.app).post(`/api/campaigns/${campaignId}/sample`).set('Cookie', auditor).attach('file', sample('muestra-valida-30.csv'), 'm.csv').expect(200);
  });

  it('does not allow append before launch', async () => {
    const res = await request(env.app).post(`/api/campaigns/${campaignId}/sample?mode=append`).set('Cookie', auditor).attach('file', sample('muestra-valida-30.csv'), 'm.csv').expect(409);
    expect(res.body.error.code).toBe('SAMPLE_MODE_NOT_ALLOWED');
  });

  it('appends while running: skips people already loaded, and never guesses about people without email', async () => {
    await Campaign.updateOne({ _id: campaignId }, { $set: { status: 'en_curso' } });
    // The same file again: everybody with email is already there and the SIN_CORREO rows cannot be recognized.
    const again = await request(env.app).post(`/api/campaigns/${campaignId}/sample?mode=append`).set('Cookie', auditor).attach('file', sample('muestra-valida-30.csv'), 'm.csv').expect(422);
    const codes = new Set(again.body.error.details.errors.map((e: { code: string }) => e.code));
    expect(codes).toEqual(new Set(['NO_EMAIL_IN_REUPLOAD']));
    // The file again with one new person and without the SIN_CORREO rows: only the new one is added.
    const csv = sample('muestra-valida-30.csv').toString('utf8').replace('\uFEFF', '').trim().split(/\r?\n/).filter((l) => !l.startsWith('SIN_CORREO'));
    csv.push('nueva.qa@andina.example,Mujer,30-40,Sede Bogotá,Técnico');
    const plusOne = await request(env.app).post(`/api/campaigns/${campaignId}/sample?mode=append`).set('Cookie', auditor).attach('file', Buffer.from(csv.join('\n')), 'm.csv').expect(200);
    expect(plusOne.body.stats).toMatchObject({ total: 1, alreadyInSample: 25 });
    expect(plusOne.body.campaign.sampleSize).toBe(31);
    const ok = await request(env.app).post(`/api/campaigns/${campaignId}/sample?mode=append`).set('Cookie', auditor).attach('file', sample('muestra-valida-pequena-12.csv'), 'p.csv').expect(200);
    expect(ok.body.campaign.sampleSize).toBe(43);
    expect(ok.body.campaign.status).toBe('en_curso');
    await Campaign.updateOne({ _id: campaignId }, { $set: { status: 'muestra_cargada' } });
    await request(env.app).post(`/api/campaigns/${campaignId}/sample`).set('Cookie', auditor).attach('file', sample('muestra-valida-30.csv'), 'm.csv').expect(200);
  });

  it('downloads the access codes for people without email (audited)', async () => {
    const res = await request(env.app).get(`/api/campaigns/${campaignId}/access-codes?format=csv`).set('Cookie', auditor).expect(200);
    const lines = res.text.replace('﻿', '').trim().split('\r\n');
    expect(lines[0]).toBe('fila,codigo,centro_trabajo,tipo_puesto,enlace');
    expect(lines).toHaveLength(6);
    const [row, code, , , link] = lines[1].split(',');
    expect(row).toBe('7');
    expect(code).toMatch(/^[A-HJKMNP-Z2-9]{8}$/);
    expect(link).toMatch(/^http:\/\/localhost:4200\/c\/[a-z2-9]{10}$/);
    const x = await request(env.app).get(`/api/campaigns/${campaignId}/access-codes?format=xlsx`).set('Cookie', auditor).buffer().parse(binaryParser).expect(200);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(x.body);
    expect(wb.worksheets[0].getRow(2).getCell(2).text).toMatch(/^[A-HJKMNP-Z2-9]{8}$/);
    expect(await AuditLog.countDocuments({ action: 'accessCodes.export', resourceId: campaignId })).toBe(2);
  });

  it('edits the campaign before launch and recomputes values', async () => {
    const res = await request(env.app).put(`/api/campaigns/${campaignId}`).set('Cookie', auditor).send(campaignInput({ scopeSize: 600, auditType: 'renovacion' })).expect(200);
    expect(res.body.campaign.sampling.minimum).toBe(52);
    expect(res.body.campaign.status).toBe('muestra_cargada');
  });

  it('editing accepts a maximum above the loaded sample (people can be added later), up to the minimum + 50 %, never above the scope', async () => {
    const res = await request(env.app).put(`/api/campaigns/${campaignId}`).set('Cookie', auditor).send(campaignInput({ scopeSize: 600, maxCompleted: 78 })).expect(200);
    expect(res.body.campaign.sampling).toMatchObject({ minimum: 52, maximum: 78 });
    const over = await request(env.app).put(`/api/campaigns/${campaignId}`).set('Cookie', auditor).send(campaignInput({ scopeSize: 600, maxCompleted: 79 })).expect(422);
    expect(over.body.error.details.problems[0]).toMatchObject({ code: 'MAXIMUM_ABOVE_LIMIT', details: { ceiling: 78 } });
    const high = await request(env.app).put(`/api/campaigns/${campaignId}`).set('Cookie', auditor).send(campaignInput({ scopeSize: 600, maxCompleted: 601 })).expect(422);
    expect(high.body.error.details.problems[0].code).toBe('MAXIMUM_ABOVE_SCOPE');
  });

  it('audit types are initial or renewal; the Bienestar component is stored', async () => {
    await request(env.app).put(`/api/campaigns/${campaignId}`).set('Cookie', auditor).send(campaignInput({ auditType: 'mantenimiento' })).expect(400);
    const res = await request(env.app).put(`/api/campaigns/${campaignId}`).set('Cookie', auditor).send(campaignInput({ wellbeing: true })).expect(200);
    expect(res.body.campaign.m1Config.wellbeing).toBe(true);
    const states = Object.fromEntries(res.body.campaign.activatedQuestions.map((q: { code: string; state: string }) => [q.code, q.state]));
    expect(states).toMatchObject({ P11: 'active', P14: 'active', P15: 'active' });
    const options = await request(env.app).get('/api/campaigns/options').set('Cookie', auditor).expect(200);
    expect(options.body.auditTypes).toEqual(['inicial', 'renovacion']);
  });

  it('no manual status changes; editable until the window opens by itself, then frozen (only appending people)', async () => {
    await request(env.app).post(`/api/campaigns/${campaignId}/status`).set('Cookie', auditor).send({ to: 'cancelada' }).expect(404);
    await Campaign.updateOne({ _id: campaignId }, { $set: { status: 'muestra_cargada', 'window.opensAt': new Date('2026-11-12T09:00:00Z') } });
    // Without the auditor's «Guardar» (decision 107) it does not open, even on the start date.
    await runScheduler(env.ctx);
    expect((await Campaign.findById(campaignId).lean())!.status).toBe('muestra_cargada');
    await request(env.app).post(`/api/campaigns/${campaignId}/sending/confirm`).set('Cookie', auditor).expect(200);
    await runScheduler(env.ctx);
    expect((await Campaign.findById(campaignId).lean())!.status).toBe('en_curso');
    await request(env.app).put(`/api/campaigns/${campaignId}`).set('Cookie', auditor).send(campaignInput()).expect(409);
    await request(env.app).post(`/api/campaigns/${campaignId}/sample`).set('Cookie', auditor).attach('file', sample('muestra-valida-30.csv'), 'm.csv').expect(409);
  });
});

describe('automatic close when the maximum of completed interviews is reached', () => {
  it('closes a running campaign (en_curso → finalizada) only once completed interviews reach the maximum', async () => {
    const res = await request(env.app).post('/api/campaigns').set('Cookie', auditor).send(campaignInput({ scopeSize: 50 })).expect(201);
    const id = res.body.campaign.id;
    expect(res.body.campaign.sampling.maximum).toBe(14);
    const campaign = (await Campaign.findById(id))!;
    const respondent = (status: string) => ({
      campaignId: campaign._id, organizationId: campaign.organizationId, module: 'M1', status,
      demographics: { sex: 'Mujer', ageBand: '30-40', workCenter: 'Sede', jobType: 'Técnico' },
    });
    await Respondent.insertMany([...Array.from({ length: 13 }, () => respondent('completed')), respondent('started')]);

    // Not running yet: never closes.
    expect(await closeIfMaximumReached(env.ctx, id)).toBe(false);
    await Campaign.updateOne({ _id: id }, { $set: { status: 'en_curso' } });
    expect(await closeIfMaximumReached(env.ctx, id)).toBe(false); // 13 of 14

    await Respondent.updateOne({ campaignId: campaign._id, status: 'started' }, { $set: { status: 'completed' } });
    expect(await closeIfMaximumReached(env.ctx, id)).toBe(true);
    const closed = (await Campaign.findById(id).lean())!;
    expect(closed.status).toBe('finalizada');
    expect(closed.statusHistory.at(-1)).toMatchObject({ from: 'en_curso', to: 'finalizada', reason: 'maximum_reached' });
    expect(await closeIfMaximumReached(env.ctx, id)).toBe(false); // already closed
    expect(await closeIfMaximumReached(env.ctx, '0123456789abcdef01234567')).toBe(false);
  });
});
