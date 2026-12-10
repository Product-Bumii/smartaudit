/**
 * Default follow-ups, used by the mock and as the fallback when the AI output is rejected by the guard
 * (decision 91). They only use approved texts (question, rephrasing, answer hint, explanation, option labels) and
 * never suggest an option: they list all of them, except the confirmation, which names the interpretation
 * proposed. When the question is asked again, it is asked with the approved rephrasing if it has one (decision 108).
 */
import type { FollowUpReason, Language } from '@smartaudit/shared';
import type { QuestionPayload } from './index';

interface Texts {
  options: (o: string) => string;
  question: (explanation: string | null, q: string) => string;
  /** No explanation, but an approved rephrasing: the question in other words. */
  rephrased: (q: string) => string;
  confirm: (labels: string) => string;
  ambiguous: (q: string) => string;
  off_topic: (q: string) => string;
  and: string;
}

const TEXTS: Record<Language, Texts> = {
  es: {
    options: (o) => `(opciones: ${o})`,
    question: (e, q) => (e ? `${e}\n\nSabiendo esto: ${q}` : `Entiendo su duda. La pregunta se refiere a su propia percepción y experiencia. ${q}`),
    rephrased: (q) => `Entiendo su duda. Se lo pregunto de otra forma: ${q}`,
    confirm: (l) => `Gracias. Entiendo que su respuesta sería «${l}». ¿Es así? Si no, cuénteme cuál sería.`,
    ambiguous: (q) => `Gracias por su respuesta. Para registrarla bien, ¿podría concretar un poco más? ${q}`,
    off_topic: (q) => `Gracias por su comentario. Volviendo a la pregunta: ${q}`,
    and: ' y ',
  },
  en: {
    options: (o) => `(options: ${o})`,
    question: (e, q) => (e ? `${e}\n\nWith this in mind: ${q}` : `I understand your doubt. The question is about your own perception and experience. ${q}`),
    rephrased: (q) => `I understand your doubt. Let me put it another way: ${q}`,
    confirm: (l) => `Thank you. I understand your answer would be "${l}". Is that right? If not, please tell me what it would be.`,
    ambiguous: (q) => `Thank you for your answer. To record it correctly, could you be a little more specific? ${q}`,
    off_topic: (q) => `Thank you for your comment. Coming back to the question: ${q}`,
    and: ' and ',
  },
  ca: {
    options: (o) => `(opcions: ${o})`,
    question: (e, q) => (e ? `${e}\n\nSabent això: ${q}` : `Entenc el seu dubte. La pregunta es refereix a la seva pròpia percepció i experiència. ${q}`),
    rephrased: (q) => `Entenc el seu dubte. L'hi pregunto d'una altra manera: ${q}`,
    confirm: (l) => `Gràcies. Entenc que la seva resposta seria «${l}». És així? Si no, expliqui'm quina seria.`,
    ambiguous: (q) => `Gràcies per la seva resposta. Per registrar-la bé, podria concretar una mica més? ${q}`,
    off_topic: (q) => `Gràcies pel seu comentari. Tornant a la pregunta: ${q}`,
    and: ' i ',
  },
  pt: {
    options: (o) => `(opções: ${o})`,
    question: (e, q) => (e ? `${e}\n\nSabendo isto: ${q}` : `Compreendo a sua dúvida. A pergunta refere-se à sua própria perceção e experiência. ${q}`),
    rephrased: (q) => `Compreendo a sua dúvida. Vou perguntar de outra forma: ${q}`,
    confirm: (l) => `Obrigado/a. Entendo que a sua resposta seria «${l}». É isso? Se não, diga-me qual seria.`,
    ambiguous: (q) => `Obrigado/a pela sua resposta. Para a registar bem, pode concretizar um pouco mais? ${q}`,
    off_topic: (q) => `Obrigado/a pelo seu comentário. Voltando à pergunta: ${q}`,
    and: ' e ',
  },
  fr: {
    options: (o) => `(options : ${o})`,
    question: (e, q) => (e ? `${e}\n\nCela étant précisé : ${q}` : `Je comprends votre doute. La question porte sur votre propre perception et expérience. ${q}`),
    rephrased: (q) => `Je comprends votre doute. Je vous pose la question autrement : ${q}`,
    confirm: (l) => `Merci. Je comprends que votre réponse serait « ${l} ». Est-ce bien cela ? Sinon, dites-moi laquelle ce serait.`,
    ambiguous: (q) => `Merci pour votre réponse. Pour bien l'enregistrer, pourriez-vous préciser un peu ? ${q}`,
    off_topic: (q) => `Merci pour votre commentaire. Pour revenir à la question : ${q}`,
    and: ' et ',
  },
};

/** A wording of the question (official text by default) + how to answer (or the options). */
export function questionWithHint(q: QuestionPayload, wording: string = q.text): string {
  const hint = q.answerHint?.trim() || (q.options.length ? TEXTS[q.language].options(q.options.map((o) => o.label).join(' · ')) : '');
  return hint ? `${wording} ${hint}` : wording;
}

/** The question asked again in a follow-up: the approved rephrasing if there is one (decision 108). */
export const reask = (q: QuestionPayload): string => questionWithHint(q, q.rephrasing?.trim() || q.text);

/**
 * First message of a question in the conversational questionnaire: the official text with the answer hint.
 * Open questions have no follow-ups, so they are asked with the approved rephrasing if there is one (decision 108).
 */
export const firstAsk = (q: QuestionPayload): string => (q.type === 'free_text' ? reask(q) : questionWithHint(q));

export function defaultClarification(q: QuestionPayload, reason: FollowUpReason = 'ambiguous', proposedCodes: readonly string[] = []): string {
  const t = TEXTS[q.language];
  const asked = reask(q);
  switch (reason) {
    case 'question': {
      const explanation = q.explanation?.trim() || null;
      return !explanation && q.rephrasing?.trim() ? t.rephrased(asked) : t.question(explanation, asked);
    }
    case 'confirm': {
      const labels = proposedCodes.map((c) => q.options.find((o) => o.code === c)?.label ?? c);
      return labels.length ? t.confirm(labels.join(t.and)) : t.ambiguous(asked);
    }
    case 'off_topic':
      return t.off_topic(asked);
    case 'ambiguous':
      return t.ambiguous(asked);
  }
}
