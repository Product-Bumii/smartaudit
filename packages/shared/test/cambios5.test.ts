/** Cambios 5: anonymization of comments (5), synthesis checks (6) and the technical panel (9). */
import { describe, expect, it } from 'vitest';
import seedQuestionnaire from '../../../seed/data/questionnaire-m1-v1.json';
import { anonymizeByRules, placeholdersIn, resolveAnonymization, safeAnonymization } from '../src/anonymize';
import type { Question } from '../src/questionnaire';
import { computeResults, type ResultAnswer, type ResultInterview } from '../src/results';
import { allowedFigures, figureIssues, synthesisQuestions, tablesKey } from '../src/synthesis';
import { DEFAULT_LLM_PRICING, estimateCost, median, technicalMetrics, type TechInterview } from '../src/technical';

describe('anonymization by rules (componente 5)', () => {
  it('replaces identifiers and the names that follow a clear cue', () => {
    const r = anonymizeByRules('Me llamo Juan Pérez y mi jefa María José no me deja salir. DNI 12345678Z, móvil +34 600 123 456, juan.perez@acme.es, https://x.example/a');
    expect(r.text).toBe('Me llamo [nombre] y mi jefa [nombre] no me deja salir. DNI [documento], móvil [teléfono], [correo], [enlace]');
    expect(r.replaced).toEqual({ email: 1, link: 1, document: 1, phone: 1, name: 2 });
  });

  it('names after honorifics and roles, in several languages; particles are part of the name', () => {
    expect(anonymizeByRules('La Sra. García de la Fuente nos ayuda.').text).toBe('La Sra. [nombre] nos ayuda.');
    // An organization area after the surname is not part of the name.
    expect(anonymizeByRules('La Sra. Ruiz de Recursos Humanos nos lo explicó.').text).toBe('La Sra. [nombre] de Recursos Humanos nos lo explicó.');
    expect(anonymizeByRules('Mi jefe Pedro Gómez, de Planta Norte, ayuda.').text).toBe('Mi jefe [nombre], de Planta Norte, ayuda.');
    expect(anonymizeByRules('My boss, John Smith, is great. Je m’appelle Claire.').text).toBe('My boss, [nombre], is great. Je m’appelle [nombre].');
    expect(anonymizeByRules('mi compañero Pedro y el director Luis Gómez Ruiz').text).toBe('mi compañero [nombre] y el director [nombre]');
    expect(anonymizeByRules('Código ABCD2345EF, NIE X1234567L').text).toBe('Código [código], NIE [documento]');
  });

  it('keeps what is not an identifier: lowercase words after a role, organization words, small numbers', () => {
    const text = 'Mi jefe nos dice que no. Recursos Humanos ayuda. Salgo a las 18 y trabajo 2 días en casa; la Dra no vino.';
    expect(anonymizeByRules(text)).toEqual({ text, replaced: {} });
    // A role word inside another word is not a cue («gerentes» → no name after it is replaced).
    expect(anonymizeByRules('Los gerentes Pablo y Ana').text).toBe('Los gerentes Pablo y Ana');
  });

  it('the AI result is accepted only when it removes or replaces words, never adds them', () => {
    expect(safeAnonymization('Mi jefe Juan es bueno', 'Mi jefe [nombre] es bueno')).toBe(true);
    expect(safeAnonymization('Mi jefe Juan es bueno', 'Mi jefe es muy bueno')).toBe(false);
    expect(safeAnonymization('Mi jefe Juan es bueno', '')).toBe(false);
    expect(safeAnonymization('Mi jefe Juan es bueno', null)).toBe(false);
    expect(safeAnonymization('uno dos tres cuatro cinco seis siete ocho nueve diez', '[nombre] uno')).toBe(false);
    expect(safeAnonymization('Áreas: Logística', 'areas: [nombre]')).toBe(true);
    expect(safeAnonymization('Tengo [dato personal]', '[dato personal]')).toBe(true);
    expect(safeAnonymization('', '[nombre]')).toBe(true);
  });

  it('final text: AI when safe (rules again on top), otherwise rules', () => {
    expect(resolveAnonymization('Hablé con Laura en Madrid', 'Hablé con [nombre] en Madrid')).toEqual({ text: 'Hablé con [nombre] en Madrid', method: 'ai' });
    expect(resolveAnonymization('Hablé con Laura, laura@x.es', 'Hablé con [nombre], [correo]')).toEqual({ text: 'Hablé con [nombre], [correo]', method: 'ai' });
    expect(resolveAnonymization(' Me llamo Ana ', 'Me llamo Ana y me encanta')).toEqual({ text: 'Me llamo [nombre]', method: 'rules' });
    expect(resolveAnonymization('Todo bien', null)).toEqual({ text: 'Todo bien', method: 'rules' });
    expect(resolveAnonymization('Todo bien', undefined).method).toBe('rules');
    expect(placeholdersIn('[nombre] y [nombre], [correo]')).toBe(3);
    expect(placeholdersIn('nada')).toBe(0);
  });
});

const questions = seedQuestionnaire.questions as Question[];
const coded = (questionCode: string, optionCodes: string[]): ResultAnswer => ({ questionCode, optionCodes, status: 'classified' });
const person = (answers: ResultAnswer[]): ResultInterview => ({ demographics: { sex: 'Mujer', ageBand: '<30' }, answers });

describe('synthesis checks (componente 6)', () => {
  const results = computeResults(questions, { auditType: 'inicial', excellence: false, wellbeing: false, norm: '1000-1' }, [
    person([coded('P1', ['SI']), coded('P2', ['MAIL', 'INTRANET']), { questionCode: 'P10', optionCodes: [], status: 'classified', freeText: 'Bien' }]),
    person([coded('P1', ['SI']), coded('P2', ['MAIL'])]),
    person([coded('P1', ['NO']), { questionCode: 'P2', optionCodes: ['ABSTENCION'], status: 'abstained' }]),
  ]);

  it('the AI gets only the closed questions that were asked, in Spanish, with their figures', () => {
    const tables = synthesisQuestions(results, questions);
    expect(tables.map((t) => t.code)).toEqual(['P1', 'P2']);
    expect(tables[0]).toMatchObject({ question: expect.stringMatching(/^¿Conoce o ha oído hablar/), multi: false, n: 3, abstentions: 0 });
    expect(tables[0].options[0]).toEqual({ label: 'Sí', count: 2, percent: 66.7 });
    expect(tables[1]).toMatchObject({ multi: true, n: 2, abstentions: 1 });
    // Unknown questions and options fall back to their codes; questions without Spanish text to ''.
    const odd = synthesisQuestions(
      { questions: [{ ...results.questions[0], options: [{ code: 'ZZ', count: 1, percent: 100, excludedFromBase: false }] }, { ...results.questions[1], code: 'X9' }] },
      [{ ...questions[0], text: { en: 'Only English' } }],
    );
    expect(odd).toEqual([expect.objectContaining({ question: '', options: [{ label: 'ZZ', count: 1, percent: 100 }] })]);
  });

  it('figures not in the tables are flagged; question codes and section numbers are not figures', () => {
    const allowed = allowedFigures(results.completed, synthesisQuestions(results, questions));
    expect(figureIssues('El 66,7 % (2 de 3 personas) conoce el modelo; P7.1 y el apartado 7.3 lo confirman. El 100 % usa el correo.', allowed)).toEqual([]);
    expect(figureIssues('Un 66.7 % lo conoce y un 70 % lo valora; 70 % de nuevo y 12,5.', allowed)).toEqual(['70', '12,5']);
    expect(figureIssues('Sin cifras.', allowed)).toEqual([]);
    expect(figureIssues('Se recogieron 24 comentarios.', allowedFigures(3, [], [24]))).toEqual([]);
    // Options out of the base have no percentage.
    const withExcluded = allowedFigures(1, [{ code: 'P8', question: '', multi: false, n: 1, abstentions: 0, options: [{ label: 'NS', count: 4, percent: null }] }]);
    expect([...withExcluded]).toEqual(['1', '100', '7.1', '7.2', '7.3', '0', '4']);
  });

  it('the tables key changes when a figure changes', () => {
    const again = computeResults(questions, { auditType: 'inicial', excellence: false, wellbeing: false, norm: '1000-1' }, [person([coded('P1', ['SI'])])]);
    expect(tablesKey(results)).toBe(tablesKey({ ...results }));
    expect(tablesKey(results)).not.toBe(tablesKey(again));
  });
});

describe('technical panel (componente 9)', () => {
  const at = (min: number) => new Date(Date.UTC(2026, 11, 1, 9, min));
  const interview = (over: Partial<TechInterview>): TechInterview => ({ completed: true, startedAt: at(0), completedAt: at(6), answers: [], followUps: [], ...over });

  it('median, cost', () => {
    expect(median([])).toBeNull();
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(estimateCost(1_000_000, 100_000, DEFAULT_LLM_PRICING)).toBe(0.55);
  });

  it('completion, duration, review rate, follow-ups and AI usage against the targets', () => {
    const m = technicalMetrics({
      invited: 5,
      interviews: [
        interview({
          answers: [
            { status: 'classified', type: 'single', reviewed: false },
            { status: 'pending_review', type: 'single', reviewed: false },
            { status: 'classified', type: 'free_text', reviewed: false },
          ],
          followUps: ['confirm', 'question'],
        }),
        interview({ completedAt: at(14), answers: [{ status: 'pending_review', type: 'multi', reviewed: true }], followUps: [null] }),
        interview({ completed: false, completedAt: null, followUps: ['off_topic'] }),
        interview({ completed: false, startedAt: null, completedAt: null }),
      ],
      usage: [
        { kind: 'classify', inputTokens: 600_000, outputTokens: 50_000, ok: true },
        { kind: 'follow_up', inputTokens: 400_000, outputTokens: 50_000, ok: false },
      ],
      pricing: DEFAULT_LLM_PRICING,
    });
    expect(m).toMatchObject({ invited: 5, started: 3, completed: 2, completionRate: 66.7, medianMinutes: 10, closedAnswers: 3, sentToReview: 2, reviewRate: 66.7, pendingReview: 1 });
    expect(m.followUps).toEqual({ total: 4, perInterview: 1.33, byReason: { question: 1, confirm: 1, ambiguous: 0, off_topic: 1, unknown: 1 } });
    expect(m.llm).toMatchObject({ calls: 2, failed: 1, inputTokens: 1_000_000, outputTokens: 100_000, cost: 0.55, costPerCompleted: 0.275, currency: 'USD' });
    expect(m.llm.byKind).toEqual({ phrase: 0, classify: 1, follow_up: 1, anonymize: 0, summarize: 0 });
    expect(m.criteria).toEqual({ completionRate: false, medianMinutes: true, reviewRate: false });
  });

  it('without data the criteria are unknown', () => {
    const m = technicalMetrics({ invited: 0, interviews: [], usage: [], pricing: DEFAULT_LLM_PRICING });
    expect(m).toMatchObject({ started: 0, completed: 0, completionRate: null, medianMinutes: null, reviewRate: null });
    expect(m.followUps.perInterview).toBeNull();
    expect(m.llm.costPerCompleted).toBeNull();
    expect(m.criteria).toEqual({ completionRate: null, medianMinutes: null, reviewRate: null });
    const good = technicalMetrics({ invited: 1, interviews: [interview({ answers: [{ status: 'classified', type: 'yes_no', reviewed: false }] })], usage: [], pricing: DEFAULT_LLM_PRICING });
    expect(good.criteria).toEqual({ completionRate: true, medianMinutes: true, reviewRate: true });
  });
});
