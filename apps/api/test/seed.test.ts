import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { missingTranslations, type Question } from '@smartaudit/shared';
import { runSeed } from '../../../seed/seed-lib';
import { Questionnaire, User } from '../src/models';
import { startTestEnv, type TestEnv } from './helpers';

let env: TestEnv;
beforeAll(async () => {
  env = await startTestEnv();
});
afterAll(() => env?.stop());

describe('seed: languages added after the first deploy', () => {
  it('fresh databases get the questionnaire in es, en, ca, pt and fr (only es approved)', async () => {
    const v1 = await Questionnaire.findOne({ module: 'M1', version: 1 }).lean();
    expect(v1!.languages.map((l) => `${l.lang}:${l.status}`)).toEqual([
      'es:approved', 'en:pending_approval', 'ca:pending_approval', 'pt:pending_approval', 'fr:pending_approval',
    ]);
  });

  it('publishes a new version with pt/fr when the latest published one lacks them, without touching it', async () => {
    // Simulate a database seeded before pt/fr existed.
    const v1 = await Questionnaire.findOne({ module: 'M1', version: 1 });
    const questions = (v1!.toObject().questions as Question[]).map((q) => {
      const strip = (t?: Record<string, string> | null) => (t ? (delete t.pt, delete t.fr, t) : t);
      strip(q.text as Record<string, string>);
      strip(q.help as Record<string, string> | null);
      q.options.forEach((o) => {
        strip(o.label as Record<string, string>);
        if (o.freeText) strip(o.freeText.label as Record<string, string>);
      });
      return q;
    });
    v1!.set({ languages: v1!.toObject().languages.filter((l) => !['pt', 'fr'].includes(l.lang)), questions });
    v1!.markModified('questions');
    await v1!.save();

    await runSeed(env.ctx.crypto, () => undefined);

    const v2 = await Questionnaire.findOne({ module: 'M1', version: 2 }).lean();
    expect(v2).toMatchObject({ status: 'published' });
    expect(v2!.languages.map((l) => `${l.lang}:${l.status}`)).toEqual([
      'es:approved', 'en:pending_approval', 'ca:pending_approval', 'pt:pending_approval', 'fr:pending_approval',
    ]);
    expect(missingTranslations(v2!.questions as Question[], 'pt')).toEqual([]);
    expect(missingTranslations(v2!.questions as Question[], 'fr')).toEqual([]);
    const untouched = await Questionnaire.findOne({ module: 'M1', version: 1 }).lean();
    expect(untouched!.languages.map((l) => l.lang)).toEqual(['es', 'en', 'ca']);

    // Idempotent: running the seed again does not create v3.
    await runSeed(env.ctx.crypto, () => undefined);
    expect(await Questionnaire.countDocuments({ module: 'M1' })).toBe(2);
  });

  it('publishes a new version with the Bienestar questions (P11–P15) when the latest one lacks them', async () => {
    const latest = (await Questionnaire.findOne({ module: 'M1' }).sort({ version: -1 }))!;
    const before = latest.version;
    latest.set({ questions: (latest.toObject().questions as Question[]).filter((q) => !/^P1[1-5]$/.test(q.code)) });
    latest.markModified('questions');
    await latest.save();
    await runSeed(env.ctx.crypto, () => undefined);
    const next = (await Questionnaire.findOne({ module: 'M1' }).sort({ version: -1 }).lean())!;
    expect(next.version).toBe(before + 1);
    const codes = (next.questions as Question[]).map((q) => q.code);
    expect(codes.slice(-6)).toEqual(['P11', 'P12', 'P13', 'P14', 'P15', 'P10']);
    expect(next.notes).toContain('preguntas añadidas: P11, P12, P13, P14, P15');
  });

  it('publishes the conversational interview, the results base and the rephrasings (seed revisions 2–4) over a questionnaire with buttons, keeping its texts', async () => {
    // Simulate the questionnaire published before the conversational interview (staging, change group 3).
    const latest = (await Questionnaire.findOne({ module: 'M1' }).sort({ version: -1 }))!;
    const before = latest.version;
    const old = (latest.toObject().questions as Question[]).map((q) => {
      const { answerMode: _m, answerHint: _h, explanation: _e, rephrasing: _r, ...rest } = q;
      return { ...rest, maxClarifications: q.type === 'free_text' ? 0 : 1, options: q.options.filter((o) => o.code !== 'NINGUNO') };
    });
    const p5 = old.find((q) => q.code === 'P5')!;
    p5.text = { ...p5.text, es: 'Texto de P5 editado por la Fundación' };
    const p1 = old.find((q) => q.code === 'P1')!;
    p1.text = { ...p1.text, es: '¿Conoce el Modelo efr (Empresa Familiarmente Responsable)?' };
    latest.set({ seedRevision: 1, questions: old });
    latest.markModified('questions');
    await latest.save();

    await runSeed(env.ctx.crypto, () => undefined);
    const next = (await Questionnaire.findOne({ module: 'M1' }).sort({ version: -1 }).lean())!;
    expect(next).toMatchObject({ version: before + 1, seedRevision: 4, status: 'published' });
    expect(next.notes).toContain('revisión 4 de la semilla (entrevista conversada, cálculo de resultados, reformulaciones aprobadas por F+f y texto de P1)');
    const byCode = Object.fromEntries((next.questions as Question[]).map((q) => [q.code, q]));
    expect(byCode.P5.text.es).toBe('Texto de P5 editado por la Fundación');
    // Revision 4: P1's official text changes (F+f) and the approved rephrasings arrive.
    expect(byCode.P1).toMatchObject({ answerMode: 'text', maxClarifications: 2 });
    expect(byCode.P1.text.es).toBe('¿Conoce o ha oído hablar de la existencia del Modelo efr de gestión de la conciliación en la organización?');
    expect(byCode['P3.1'].rephrasing!.es).toBe('¿Sabe quién es la persona responsable de la gestión del modelo efr (mánager efr) en su entidad?');
    expect(byCode.P10.rephrasing!.es).toMatch(/^¿Desea añadir algún comentario/);
    expect(byCode.P5.rephrasing).toBeUndefined();
    expect(byCode.P1.answerHint!.es).toBe('Puede responder que sí, que no o que no lo sabe.');
    expect(byCode['P3.1'].explanation!.es).toMatch(/^El Mánager efr es la persona/);
    expect(byCode.P2.options.map((o) => o.code)).toEqual(['INTRANET', 'MAIL', 'REUNIONES', 'BOCA_A_BOCA', 'OTROS', 'NINGUNO']);
    expect(byCode.P10).toMatchObject({ maxClarifications: 0 });
    expect(byCode.P8.results).toEqual({ excludeFromBase: ['NS_NC'] });
    expect(byCode.P10.answerMode).toBeUndefined();

    // Idempotent, and a draft blocks it.
    await runSeed(env.ctx.crypto, () => undefined);
    expect((await Questionnaire.findOne({ module: 'M1' }).sort({ version: -1 }).lean())!.version).toBe(before + 1);
    await Questionnaire.updateOne({ version: before + 1 }, { $set: { seedRevision: 1 } });
    await Questionnaire.create({ module: 'M1', version: before + 2, status: 'draft', questions: [] });
    const logs: string[] = [];
    await runSeed(env.ctx.crypto, (m) => logs.push(m));
    expect(logs.some((m) => /revisión 4 de la semilla .* not applied \(a draft exists\)/.test(m))).toBe(true);
    await Questionnaire.deleteOne({ version: before + 2, status: 'draft' });
  });

  it('from revision 3, only the rephrasings and the text of P1 change; --questionnaire-only touches nothing else', async () => {
    const latest = (await Questionnaire.findOne({ module: 'M1', status: 'published' }).sort({ version: -1 }))!;
    const before = latest.version;
    const questions = (latest.toObject().questions as Question[]).map(({ rephrasing: _r, ...q }) => q);
    const p4 = questions.find((q) => q.code === 'P4')!;
    p4.answerHint = { es: 'Frase de respuesta editada' };
    latest.set({ seedRevision: 3, questions });
    latest.markModified('questions');
    await latest.save();
    const users = await User.countDocuments();
    await User.deleteMany({});

    const logs: string[] = [];
    await runSeed(env.ctx.crypto, (m) => logs.push(m), { questionnaireOnly: true });
    expect(await User.countDocuments()).toBe(0);
    const next = (await Questionnaire.findOne({ module: 'M1' }).sort({ version: -1 }).lean())!;
    expect(next).toMatchObject({ version: before + 1, seedRevision: 4 });
    expect(next.notes).toContain('revisión 4 de la semilla (reformulaciones aprobadas por F+f y texto de P1)');
    const p4next = (next.questions as Question[]).find((q) => q.code === 'P4')!;
    expect(p4next.rephrasing!.es).toMatch(/^En comparación con otras empresas de su entorno/);
    // Revised fields come from the seed again (as in revisions 2–3).
    expect(p4next.answerHint!.es).toBe('¿Diría que está por encima, en la media o por debajo? También puede decirnos que no lo sabe.');

    await runSeed(env.ctx.crypto, () => undefined);
    expect(await User.countDocuments()).toBe(users);
  });
});
