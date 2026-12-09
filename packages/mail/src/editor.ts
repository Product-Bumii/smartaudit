/**
 * Rules for editing email texts from Configuración → Correos (superadmins, decision 106). Deterministic and tested:
 * which emails can be edited, which `{{variables}}` each one accepts and requires, and the checks a text must pass
 * before it is saved. The rendering itself is `renderTemplate` (placeholders are HTML-escaped).
 */
import type { Language } from '@smartaudit/shared';
import type { TemplateKey, TemplateText } from './templates';

/** Emails people receive. `mail_test` is internal and not editable. */
export const EDITABLE_TEMPLATES = ['magic_link', 'account_created', 'invitation', 'reminder'] as const satisfies readonly TemplateKey[];
export type EditableTemplate = (typeof EDITABLE_TEMPLATES)[number];
export const isEditableTemplate = (key: string): key is EditableTemplate => (EDITABLE_TEMPLATES as readonly string[]).includes(key);

/** The paragraph that renders the button with the link. Every editable email has exactly one. */
export const BUTTON_PARAGRAPH = '{{button}}';

/** Variables each email can use (`allowed`) and must keep (`required`), in the subject or the paragraphs. */
export const TEMPLATE_VARIABLES: Record<EditableTemplate, { allowed: readonly string[]; required: readonly string[] }> = {
  magic_link: { allowed: ['minutes'], required: ['minutes'] },
  account_created: { allowed: ['role', 'organization'], required: ['role'] },
  invitation: { allowed: ['organization', 'closes'], required: ['organization', 'closes'] },
  reminder: { allowed: ['organization', 'closes'], required: ['organization', 'closes'] },
};

/** Example values for the preview and the test email. */
export const SAMPLE_VARIABLES: Record<Language, Record<string, string>> = {
  es: { minutes: '15', role: 'auditoría', organization: 'Andina Servicios SAS', closes: '23 de diciembre de 2026' },
  en: { minutes: '15', role: 'auditor', organization: 'Andina Servicios SAS', closes: '23 December 2026' },
  ca: { minutes: '15', role: 'auditoria', organization: 'Andina Servicios SAS', closes: '23 de desembre de 2026' },
  pt: { minutes: '15', role: 'auditoria', organization: 'Andina Servicios SAS', closes: '23 de dezembro de 2026' },
  fr: { minutes: '15', role: 'audit', organization: 'Andina Servicios SAS', closes: '23 décembre 2026' },
};

export const TEMPLATE_LIMITS = { subject: 200, heading: 120, button: 60, paragraph: 2000, paragraphs: 12 } as const;

export type TemplateIssue =
  | { code: 'EMPTY_SUBJECT' }
  | { code: 'EMPTY_BUTTON' }
  | { code: 'NO_PARAGRAPHS' }
  | { code: 'EMPTY_PARAGRAPH'; paragraph: number }
  | { code: 'TOO_LONG'; field: 'subject' | 'heading' | 'button' | 'paragraph'; max: number; paragraph?: number }
  | { code: 'TOO_MANY_PARAGRAPHS'; max: number }
  | { code: 'BUTTON_COUNT'; count: number }
  | { code: 'UNKNOWN_VARIABLE'; variable: string }
  | { code: 'VARIABLE_NOT_ALLOWED_HERE'; variable: string; field: 'heading' | 'button' }
  | { code: 'MISSING_VARIABLE'; variable: string };

const VARIABLE = /\{\{\s*(\w+)\s*\}\}/g;
export const variablesIn = (text: string): string[] => [...text.matchAll(VARIABLE)].map((m) => m[1]);

/** `{{ name }}` → `{{name}}` (the form `renderTemplate` fills). */
const canonical = (text: string) => text.trim().replace(VARIABLE, '{{$1}}');

/** Trims every field, writes variables as `{{name}}` and drops a blank heading: what is checked is what is saved. */
export function normalizeTemplate(t: TemplateText): TemplateText {
  const heading = canonical(t.heading ?? '');
  return {
    subject: canonical(t.subject),
    ...(heading ? { heading } : {}),
    body: t.body.map(canonical),
    button: canonical(t.button ?? ''),
  };
}

/** Problems that prevent saving a text. Empty list = it can be saved. Expects a normalized text. */
export function validateTemplate(key: EditableTemplate, t: TemplateText): TemplateIssue[] {
  const issues: TemplateIssue[] = [];
  const { allowed, required } = TEMPLATE_VARIABLES[key];

  if (!t.subject) issues.push({ code: 'EMPTY_SUBJECT' });
  if (t.subject.length > TEMPLATE_LIMITS.subject) issues.push({ code: 'TOO_LONG', field: 'subject', max: TEMPLATE_LIMITS.subject });
  if (t.heading && t.heading.length > TEMPLATE_LIMITS.heading) issues.push({ code: 'TOO_LONG', field: 'heading', max: TEMPLATE_LIMITS.heading });
  if (!t.button) issues.push({ code: 'EMPTY_BUTTON' });
  if ((t.button ?? '').length > TEMPLATE_LIMITS.button) issues.push({ code: 'TOO_LONG', field: 'button', max: TEMPLATE_LIMITS.button });

  const texts = t.body.filter((p) => p !== BUTTON_PARAGRAPH);
  if (texts.length === 0) issues.push({ code: 'NO_PARAGRAPHS' });
  if (t.body.length > TEMPLATE_LIMITS.paragraphs + 1) issues.push({ code: 'TOO_MANY_PARAGRAPHS', max: TEMPLATE_LIMITS.paragraphs });
  t.body.forEach((p, i) => {
    if (!p) issues.push({ code: 'EMPTY_PARAGRAPH', paragraph: i + 1 });
    if (p.length > TEMPLATE_LIMITS.paragraph) issues.push({ code: 'TOO_LONG', field: 'paragraph', max: TEMPLATE_LIMITS.paragraph, paragraph: i + 1 });
  });
  const buttons = t.body.filter((p) => p === BUTTON_PARAGRAPH).length;
  if (buttons !== 1) issues.push({ code: 'BUTTON_COUNT', count: buttons });

  // Variables are filled in the subject and the paragraphs, not in the heading or the button text.
  const used = [t.subject, ...texts].flatMap(variablesIn);
  for (const v of new Set(used)) if (!allowed.includes(v)) issues.push({ code: 'UNKNOWN_VARIABLE', variable: v });
  for (const [field, text] of [['heading', t.heading ?? ''], ['button', t.button ?? '']] as const) {
    for (const v of new Set(variablesIn(text))) issues.push({ code: 'VARIABLE_NOT_ALLOWED_HERE', variable: v, field });
  }
  for (const v of required) if (!used.includes(v)) issues.push({ code: 'MISSING_VARIABLE', variable: v });
  return issues;
}
