/**
 * Anonymization of open comments (P10, P14, P15) · Cambios 5, componente 5 (decision 101).
 *
 * Two passes, the first and the last in code:
 * 1. Rules (`anonymizeByRules`): emails, links, phones, identity documents, codes and the names that follow a
 *    clear cue («me llamo…», «mi jefe…», «Sra. …»). Always applied, also when there is no AI.
 * 2. The AI (`LlmProvider.anonymizeComment`) receives the text already passed through the rules and may only
 *    replace fragments with the placeholders. `safeAnonymization` checks that it did not add, rewrite or lose too
 *    much text; if it did, the rules result is kept. The rules run again over the AI text.
 * The auditor can still correct the result (method `edited`).
 */

/** Placeholders, always in Spanish (the report is in Spanish). */
export const PLACEHOLDERS = {
  name: '[nombre]',
  email: '[correo]',
  link: '[enlace]',
  phone: '[teléfono]',
  document: '[documento]',
  code: '[código]',
  /** Only the AI uses it: a detail that points to one person (a named illness, a union role…). */
  personal: '[dato personal]',
} as const;
export type PlaceholderKind = keyof typeof PLACEHOLDERS;
const PLACEHOLDER_VALUES: readonly string[] = Object.values(PLACEHOLDERS);

export const ANONYMIZATION_METHODS = ['rules', 'ai', 'edited'] as const;
export type AnonymizationMethod = (typeof ANONYMIZATION_METHODS)[number];

/** A capitalized word that may be part of a name («Juan», «María José», «O'Neill», «Ana-Belén»). */
const NAME_WORD = "\\p{Lu}[\\p{Ll}'’-]+";
/** Capitalized words that start an organization area, not a surname («la Sra. Ruiz de Recursos Humanos»). */
const AREA_WORDS = 'Recursos|Humanos|Dirección|Administración|Departamento|Área|Planta|Sede|Calidad|Producción|Personas|Compras|Ventas|Logística|Finanzas|Marketing|Operaciones|Prevención|Comité|Empresa|Fundación';
/** One to three name words, joined by spaces or particles («Juan de la Cruz»). */
const NAME = `${NAME_WORD}(?:\\s+(?:(?:de|del|la|los|da|do|dos|das|van|von|le)\\s+)*(?!(?:${AREA_WORDS})(?![\\p{L}]))${NAME_WORD}){0,2}`;

/** Case-insensitive first letter only: a name must still start with a capital (the `i` flag would break that). */
const anyCase = (alternatives: string) =>
  `(?:${alternatives
    .split('|')
    .map((w) => `[${w[0].toUpperCase()}${w[0].toLowerCase()}]${w.slice(1)}`)
    .join('|')})`;

const CUES_SELF = anyCase("me llamo|mi nombre es|my name is|chamo-me|o meu nome é|je m['’]appelle|mon nom est");
const HONORIFICS = '(?:Sr\\.?|Sra\\.?|Srta\\.?|Don|Doña|Dña\\.?|D\\.|Dr\\.?|Dra\\.?|Mr\\.?|Mrs\\.?|Ms\\.?|Miss|Mme\\.?|Mlle\\.?|Senhor|Senhora)';
const ROLES = anyCase(
  'jefe|jefa|responsable|supervisor|supervisora|director|directora|gerente|manager|mánager|compañero|compañera|coordinador|coordinadora|encargado|encargada|' +
    'boss|colleague|chefe|colega|gestor|gestora|chef|collègue|directeur|directrice',
);
const OWNERS = anyCase('mi|nuestro|nuestra|el|la|my|our|the|o meu|a minha|o nosso|a nossa|mon|ma|notre|le');

interface Rule {
  kind: PlaceholderKind;
  re: RegExp;
  /** Name rules: group 1 (the cue) is kept and group 2 replaced; the whole match otherwise. */
  group?: 2;
}

const RULES: Rule[] = [
  { kind: 'email', re: /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g },
  { kind: 'link', re: /\bhttps?:\/\/\S+|\bwww\.\S+/gi },
  // Spanish DNI / NIE, Portuguese CC, Colombian cédula (digits are caught by the phone rule).
  { kind: 'document', re: /\b[XYZ]?\d{7,8}-?[A-Z]\b/gi },
  // Access codes, employee numbers and the like: 8+ capitals and digits, with at least one of each.
  { kind: 'code', re: /\b(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{8,}\b/g },
  { kind: 'phone', re: /\+?\d[\d\s.-]{6,}\d/g },
  { kind: 'name', re: new RegExp(`(${CUES_SELF}\\s+)(${NAME})`, 'gu'), group: 2 },
  { kind: 'name', re: new RegExp(`((?<![\\p{L}])${HONORIFICS}\\s+)(${NAME})`, 'gu'), group: 2 },
  { kind: 'name', re: new RegExp(`((?<![\\p{L}])${OWNERS}\\s+${ROLES},?\\s+)(${NAME})`, 'gu'), group: 2 },
];

export interface RulesResult {
  text: string;
  /** Replacements made, by kind. */
  replaced: Partial<Record<PlaceholderKind, number>>;
}

/** First pass, in code: replaces identifiers and the names that follow a clear cue. */
export function anonymizeByRules(text: string): RulesResult {
  const replaced: RulesResult['replaced'] = {};
  let out = text;
  for (const { kind, re, group } of RULES) {
    out = out.replace(re, (...m: string[]) => {
      replaced[kind] = (replaced[kind] ?? 0) + 1;
      return group ? `${m[1]}${PLACEHOLDERS[kind]}` : PLACEHOLDERS[kind];
    });
  }
  return { text: out, replaced };
}

const words = (s: string): string[] =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .match(/[\p{L}\p{N}]+/gu) ?? [];

const withoutPlaceholders = (s: string): string => PLACEHOLDER_VALUES.reduce((t, p) => t.split(p).join(' '), s);

/**
 * Guard for the AI pass: the result may only remove words or replace them with the placeholders. It must not
 * add words that were not in the text, nor keep less than 40 % of its words (that would lose the comment).
 */
export function safeAnonymization(original: string, candidate: string | null | undefined): boolean {
  const c = (candidate ?? '').trim();
  if (!c) return false;
  const source = new Set(words(withoutPlaceholders(original)));
  const kept = words(withoutPlaceholders(c));
  if (kept.some((w) => !source.has(w))) return false;
  const total = words(withoutPlaceholders(original)).length;
  return kept.length >= Math.floor(total * 0.4);
}

export interface AnonymizationResult {
  text: string;
  method: Exclude<AnonymizationMethod, 'edited'>;
}

/**
 * Final text of a comment: the AI result when it passes the guard (with the rules applied again on top),
 * otherwise the rules result.
 */
export function resolveAnonymization(original: string, aiText: string | null | undefined): AnonymizationResult {
  const rules = anonymizeByRules(original.trim()).text;
  if (aiText !== null && aiText !== undefined && safeAnonymization(rules, aiText)) {
    return { text: anonymizeByRules(aiText.trim()).text, method: 'ai' };
  }
  return { text: rules, method: 'rules' };
}

/** Placeholders present in a text (to highlight them in the interface and count them). */
export function placeholdersIn(text: string): number {
  return PLACEHOLDER_VALUES.reduce((n, p) => n + (text.split(p).length - 1), 0);
}
