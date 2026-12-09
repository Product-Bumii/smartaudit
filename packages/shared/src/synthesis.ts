/**
 * AI synthesis of section 7.3 · Cambios 5, componente 6 (decision 102). Deterministic parts:
 * - `synthesisQuestions`: the compact tables the AI receives (Spanish texts, percentages already calculated).
 * - `figureIssues`: figures in a synthesis that are not in the tables (the AI must copy them, never calculate).
 * - `tablesKey`: what a synthesis was written from; if the tables change (a late review), it is outdated.
 */
import type { CampaignResults } from './results';
import type { Question } from './questionnaire';

export interface SynthesisQuestion {
  code: string;
  question: string;
  multi: boolean;
  /** Valid answers: the base of the percentages. */
  n: number;
  abstentions: number;
  options: { label: string; count: number; percent: number | null }[];
}

/** Closed questions that were asked, with their figures, in Spanish (the report is always in Spanish). */
export function synthesisQuestions(results: Pick<CampaignResults, 'questions'>, questions: readonly Question[]): SynthesisQuestion[] {
  const byCode = new Map(questions.map((q) => [q.code, q]));
  return results.questions
    .filter((r) => r.type !== 'free_text' && r.answered - r.outsideCondition > 0 && byCode.has(r.code))
    .map((r) => {
      const q = byCode.get(r.code)!;
      return {
        code: r.code,
        question: q.text.es ?? '',
        multi: r.type === 'multi',
        n: r.valid,
        abstentions: r.abstentions,
        options: r.options.map((o) => ({ label: q.options.find((x) => x.code === o.code)?.label.es ?? o.code, count: o.count, percent: o.percent })),
      };
    });
}

/** «45,5» and «45.5» are the same figure; «45,0» is «45». */
const canonical = (n: string): string => String(Number(n.replace(',', '.')));

/**
 * Figures a synthesis may contain: the ones in the tables, the number of interviews, the section numbers and
 * `extra` counts (e.g. the number of comments, in total and per question).
 */
export function allowedFigures(completed: number, tables: readonly SynthesisQuestion[], extra: readonly number[] = []): Set<string> {
  const allowed = new Set<string>([String(completed), '100', '7.1', '7.2', '7.3', ...extra.map(String)]);
  for (const t of tables) {
    allowed.add(String(t.n));
    allowed.add(String(t.abstentions));
    for (const o of t.options) {
      allowed.add(String(o.count));
      if (o.percent !== null) allowed.add(canonical(String(o.percent)));
    }
  }
  return allowed;
}

/**
 * Figures of the text that are not in the tables (question codes such as «P7.1» are not figures). An empty list
 * means every figure can be traced to the deterministic calculation.
 */
export function figureIssues(text: string, allowed: ReadonlySet<string>): string[] {
  const found = text.match(/(?<![\p{L}\d.,])\d+(?:[.,]\d+)?/gu) ?? [];
  return [...new Set(found.filter((f) => !allowed.has(canonical(f))))];
}

/** Stable description of the tables a synthesis was written from. */
export function tablesKey(results: Pick<CampaignResults, 'completed' | 'questions'>): string {
  return JSON.stringify([results.completed, results.questions.map((q) => [q.code, q.valid, q.abstentions, q.noValidAnswer, q.pendingReview, q.comments, q.options.map((o) => o.count)])]);
}
