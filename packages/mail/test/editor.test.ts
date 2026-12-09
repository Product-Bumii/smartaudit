import { describe, expect, it } from 'vitest';
import { LANGUAGES } from '@smartaudit/shared';
import {
  BUTTON_PARAGRAPH,
  DEFAULT_TEMPLATES,
  EDITABLE_TEMPLATES,
  isEditableTemplate,
  normalizeTemplate,
  renderTemplate,
  SAMPLE_VARIABLES,
  TEMPLATE_VARIABLES,
  validateTemplate,
  variablesIn,
  type TemplateText,
} from '../src';

const invitation = (over: Partial<TemplateText> = {}): TemplateText =>
  normalizeTemplate({
    subject: 'Tu opinión en {{organization}}',
    heading: 'te invitamos',
    body: ['Hola:', 'Hasta el {{closes}}.', BUTTON_PARAGRAPH],
    button: 'Empezar',
    ...over,
  });

describe('editable email texts', () => {
  it('every default text, in every language, passes the checks', () => {
    for (const key of EDITABLE_TEMPLATES) for (const lang of LANGUAGES) expect(validateTemplate(key, normalizeTemplate(DEFAULT_TEMPLATES[key][lang])), `${key}/${lang}`).toEqual([]);
  });

  it('every default text uses only its allowed variables and has sample values for them', () => {
    for (const key of EDITABLE_TEMPLATES) {
      for (const lang of LANGUAGES) {
        const t = DEFAULT_TEMPLATES[key][lang];
        for (const v of [t.subject, ...t.body].flatMap(variablesIn).filter((v) => v !== 'button')) expect(TEMPLATE_VARIABLES[key].allowed).toContain(v);
        for (const v of TEMPLATE_VARIABLES[key].allowed) expect(SAMPLE_VARIABLES[lang][v]).toBeTruthy();
      }
    }
  });

  it('only the emails people receive are editable', () => {
    expect(isEditableTemplate('invitation')).toBe(true);
    expect(isEditableTemplate('mail_test')).toBe(false);
    expect(isEditableTemplate('nope')).toBe(false);
  });

  it('normalizes spaces, variable syntax and a blank heading', () => {
    expect(normalizeTemplate({ subject: '  En {{ organization }} ', heading: '  ', body: [' {{ button }} ', ' Hola '], button: ' Ir ' })).toEqual({
      subject: 'En {{organization}}',
      body: [BUTTON_PARAGRAPH, 'Hola'],
      button: 'Ir',
    });
    expect(normalizeTemplate({ subject: 'x', body: ['y'] }).button).toBe('');
  });

  it('a valid text has no issues', () => {
    expect(validateTemplate('invitation', invitation())).toEqual([]);
  });

  it('required variables cannot be removed', () => {
    expect(validateTemplate('invitation', invitation({ subject: 'Tu opinión' }))).toEqual([{ code: 'MISSING_VARIABLE', variable: 'organization' }]);
    expect(validateTemplate('magic_link', normalizeTemplate({ subject: 'Acceso', body: ['Entra.', BUTTON_PARAGRAPH], button: 'Entrar' }))).toEqual([{ code: 'MISSING_VARIABLE', variable: 'minutes' }]);
  });

  it('rejects variables the email does not have, and variables in the heading or the button', () => {
    expect(validateTemplate('invitation', invitation({ body: ['Hola {{name}}, hasta el {{closes}}.', BUTTON_PARAGRAPH] }))).toEqual([{ code: 'UNKNOWN_VARIABLE', variable: 'name' }]);
    expect(validateTemplate('invitation', invitation({ heading: 'en {{organization}}', button: 'Ir a {{closes}}' }))).toEqual([
      { code: 'VARIABLE_NOT_ALLOWED_HERE', variable: 'organization', field: 'heading' },
      { code: 'VARIABLE_NOT_ALLOWED_HERE', variable: 'closes', field: 'button' },
    ]);
    // {{button}} inside a sentence is not the button paragraph.
    expect(validateTemplate('invitation', invitation({ body: ['Pulsa {{button}} hasta el {{closes}}.'] })).map((i) => i.code)).toEqual(['BUTTON_COUNT', 'UNKNOWN_VARIABLE']);
  });

  it('exactly one button with text', () => {
    expect(validateTemplate('invitation', invitation({ body: ['Hasta el {{closes}}.'] }))).toEqual([{ code: 'BUTTON_COUNT', count: 0 }]);
    expect(validateTemplate('invitation', invitation({ body: ['Hasta el {{closes}}.', BUTTON_PARAGRAPH, BUTTON_PARAGRAPH] }))).toEqual([{ code: 'BUTTON_COUNT', count: 2 }]);
    expect(validateTemplate('invitation', invitation({ button: '' }))).toEqual([{ code: 'EMPTY_BUTTON' }]);
  });

  it('empty and too long fields', () => {
    const long = (n: number) => 'x'.repeat(n);
    expect(validateTemplate('invitation', invitation({ subject: '' })).map((i) => i.code)).toEqual(['EMPTY_SUBJECT', 'MISSING_VARIABLE']);
    expect(validateTemplate('invitation', invitation({ body: ['Hasta el {{closes}}.', '', BUTTON_PARAGRAPH] }))).toEqual([{ code: 'EMPTY_PARAGRAPH', paragraph: 2 }]);
    expect(validateTemplate('invitation', invitation({ body: [BUTTON_PARAGRAPH], subject: '{{organization}} {{closes}}' }))).toEqual([{ code: 'NO_PARAGRAPHS' }]);
    expect(validateTemplate('invitation', invitation({ subject: `{{organization}} ${long(200)}` }))).toEqual([{ code: 'TOO_LONG', field: 'subject', max: 200 }]);
    expect(validateTemplate('invitation', invitation({ heading: long(121) }))).toEqual([{ code: 'TOO_LONG', field: 'heading', max: 120 }]);
    expect(validateTemplate('invitation', invitation({ button: long(61) }))).toEqual([{ code: 'TOO_LONG', field: 'button', max: 60 }]);
    expect(validateTemplate('invitation', invitation({ body: [`{{closes}} ${long(2000)}`, BUTTON_PARAGRAPH] }))).toEqual([{ code: 'TOO_LONG', field: 'paragraph', max: 2000, paragraph: 1 }]);
    expect(validateTemplate('invitation', invitation({ body: ['{{closes}}', ...Array(12).fill('p'), BUTTON_PARAGRAPH] }))).toEqual([{ code: 'TOO_MANY_PARAGRAPHS', max: 12 }]);
  });

  it('an edited text renders with its variables filled and escaped', () => {
    const t = invitation({ body: ['Hola <b>equipo</b> de {{organization}}, hasta el {{closes}}.', BUTTON_PARAGRAPH] });
    const m = renderTemplate('invitation', 'es', { ...SAMPLE_VARIABLES.es, url: 'https://x/i/abc' }, { invitation: { es: t } });
    expect(m.subject).toBe('Tu opinión en Andina Servicios SAS');
    expect(m.html).toContain('Hola &lt;b&gt;equipo&lt;/b&gt; de Andina Servicios SAS, hasta el 23 de diciembre de 2026.');
    expect(m.text).toContain('https://x/i/abc');
  });
});
