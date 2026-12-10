/**
 * Zod schemas for API input validation. Shared by the API (server-side validation) and usable
 * by the web client for typing.
 */
import { z } from 'zod';
import { isValidTimeZone } from './business-days';
import { ANSWER_MODES, AUDIT_TYPES, REVIEW_DECISIONS, AVAILABLE_LANGUAGES, CAMPAIGN_STATUSES, ENTITY_STATUSES, LANGUAGES, QUESTION_TYPES, ROLES } from './enums';
import type { Activation } from './questionnaire';

export const objectIdSchema = z.string().regex(/^[a-f0-9]{24}$/i, 'INVALID_ID');
export const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'INVALID_DATE');
export const languageSchema = z.enum(LANGUAGES);
/** Languages that can be chosen (interface, organizations, users, campaigns); `ca` is hidden (decision 66). */
export const availableLanguageSchema = z.enum(AVAILABLE_LANGUAGES);

export const emailSchema = z.preprocess(
  (v) => (typeof v === 'string' ? v.trim().toLowerCase() : v),
  z.email().max(254),
);

export const timeZoneSchema = z.string().min(1).refine(isValidTimeZone, 'INVALID_TIME_ZONE');
export const countrySchema = z.string().regex(/^[A-Z]{2}$/, 'INVALID_COUNTRY');

// ---------- Auth
export const magicLinkRequestSchema = z.object({ email: emailSchema, language: availableLanguageSchema.optional() });
export const magicLinkVerifySchema = z.object({ token: z.string().min(20).max(200) });
export const selectAccountSchema = z.object({ userId: objectIdSchema });

// ---------- Audit entities, organizations, assignments and users
export const auditEntityCreateSchema = z.object({
  name: z.string().trim().min(1).max(200),
  /** Optional: some certification bodies work in several countries. */
  country: countrySchema.nullable().optional(),
  coordinatorEmail: emailSchema.optional(),
});
export const auditEntityUpdateSchema = auditEntityCreateSchema
  .omit({ coordinatorEmail: true })
  .partial()
  .extend({ status: z.enum(ENTITY_STATUSES).optional() });

/** Superadmins: audit entity and coordinator of an organization (`null` unassigns). */
export const organizationAssignmentSchema = z.object({
  auditEntityId: objectIdSchema.nullable(),
  coordinatorId: objectIdSchema.nullable(),
});
/** Coordinator (or superadmin): responsible auditor of an organization. */
export const auditorAssignmentSchema = z.object({ auditorId: objectIdSchema.nullable() });

export const organizationCreateSchema = z.object({
  name: z.string().trim().min(1).max(200),
  country: countrySchema,
  timeZone: timeZoneSchema,
  defaultLanguage: availableLanguageSchema,
  auditEntityId: objectIdSchema.nullable().optional(),
  coordinatorId: objectIdSchema.nullable().optional(),
});
export const organizationUpdateSchema = organizationCreateSchema
  .omit({ auditEntityId: true, coordinatorId: true })
  .partial()
  .extend({ status: z.enum(ENTITY_STATUSES).optional() });

export const userCreateSchema = z.object({ email: emailSchema, preferredLanguage: availableLanguageSchema.optional() });
export const userStatusSchema = z.object({ status: z.enum(ENTITY_STATUSES) });
export const superadminCreateSchema = userCreateSchema.extend({
  role: z.enum(ROLES).refine((r) => r.startsWith('SUPERADMIN'), 'INVALID_ROLE'),
});
export const userPreferencesSchema = z.object({ preferredLanguage: availableLanguageSchema });

// ---------- Configuration
export const samplingBracketSchema = z.object({
  min: z.number().int().min(1),
  max: z.number().int().min(1).nullable(),
  required: z.number().int().min(1),
  rangeMax: z.number().int().min(1).nullable().optional(),
});
export const samplingTableInputSchema = z.object({
  brackets: z.array(samplingBracketSchema).min(1).max(50),
  notes: z.string().max(1000).optional(),
});


const localizedTextSchema = z.partialRecord(languageSchema, z.string().max(2000));

export const activationSchema: z.ZodType<Activation> = z.lazy(() =>
  z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('always') }),
    z.object({ kind: z.literal('answer_in'), question: z.string().min(1), values: z.array(z.string()).min(1) }),
    z.object({
      kind: z.literal('campaign_in'),
      field: z.enum(['auditType', 'excellence', 'wellbeing', 'norm']),
      values: z.array(z.union([z.string(), z.boolean()])).min(1),
    }),
    z.object({ kind: z.literal('all'), of: z.array(activationSchema).min(1) }),
    z.object({ kind: z.literal('any'), of: z.array(activationSchema).min(1) }),
    z.object({ kind: z.literal('not'), expr: activationSchema }),
  ]),
);

export const questionSchema = z.object({
  code: z.string().regex(/^[A-Z0-9_.]{1,20}$/),
  block: z.string().min(1).max(50),
  order: z.number().int().min(1),
  type: z.enum(QUESTION_TYPES),
  text: localizedTextSchema,
  help: localizedTextSchema.nullable().optional(),
  answerMode: z.enum(ANSWER_MODES).optional(),
  answerHint: localizedTextSchema.nullable().optional(),
  explanation: localizedTextSchema.nullable().optional(),
  rephrasing: localizedTextSchema.nullable().optional(),
  results: z.object({ excludeFromBase: z.array(z.string().regex(/^[A-Z0-9_]{1,40}$/)).max(20).optional() }).nullable().optional(),
  options: z.array(
    z.object({
      code: z.string().regex(/^[A-Z0-9_]{1,40}$/),
      label: localizedTextSchema,
      freeText: z.object({ label: localizedTextSchema, required: z.boolean() }).nullable().optional(),
    }),
  ),
  activation: activationSchema,
  mandatory: z.boolean(),
  allowAbstain: z.boolean().default(true),
  maxClarifications: z.number().int().min(0).max(3).default(1),
  reportMapping: z.string().max(100).nullable().optional(),
});
export const questionnaireDraftUpdateSchema = z.object({
  title: z.string().max(200).optional(),
  questions: z.array(questionSchema).min(1).max(100),
});
export const questionnaireLanguageSchema = z.object({ lang: languageSchema });

/** An email text edited in Configuración → Correos. Generous limits here; the real checks are in @smartaudit/mail. */
export const mailTemplateTextSchema = z.object({
  subject: z.string().max(1000),
  heading: z.string().max(1000).optional(),
  body: z.array(z.string().max(5000)).max(30),
  button: z.string().max(1000).optional(),
});
export const mailTemplateSaveSchema = z.object({ template: mailTemplateTextSchema });
export const mailTemplateTestSchema = z.object({ template: mailTemplateTextSchema, to: emailSchema });

/** Test email from the settings page (superadmins): checks the SMTP configuration of the server. */
export const mailTestSchema = z.object({ to: emailSchema });

export const settingsUpdateSchema = z.object({
  confidenceThreshold: z.number().min(0).max(1).optional(),
  /** Maximum of completed interviews: at most this % above the minimum (decision 100). */
  maximumOverMinimumPercent: z.number().int().min(0).max(500).optional(),
  llmProvider: z.string().min(1).max(50).optional(),
  mailFromName: z.string().min(1).max(100).optional(),
  mailFromAddress: emailSchema.optional(),
  norms: z.array(z.string().min(1).max(20)).min(1).optional(),
  /** Prices used to estimate the AI cost in the technical panel (decision 103). */
  llmPricing: z
    .object({
      inputPerMillion: z.number().min(0).max(1000),
      outputPerMillion: z.number().min(0).max(1000),
      currency: z.string().trim().regex(/^[A-Z]{3}$/),
    })
    .optional(),
  retention: z
    .object({
      enabled: z.boolean(),
      deleteContactsAfterDays: z.number().int().min(1).nullable(),
      anonymizeResponsesAfterYears: z.number().int().min(1).nullable(),
    })
    .optional(),
});

// ---------- Campaigns
export const campaignM1InputSchema = z.object({
  reference: z.string().trim().max(120).optional(),
  norm: z.string().min(1).max(20),
  auditType: z.enum(AUDIT_TYPES),
  excellence: z.boolean(),
  /** Bienestar component: activates P11–P15. */
  wellbeing: z.boolean().default(false),
  efrManagerName: z.string().trim().max(200).nullable().optional(),
  interviewStartDate: isoDateSchema,
  scopeSize: z.number().int().min(1).max(10_000_000),
  auditorMinimum: z.number().int().min(1).nullable().optional(),
  maxCompleted: z.number().int().min(1).nullable().optional(),
  languages: z.array(availableLanguageSchema).min(1).max(AVAILABLE_LANGUAGES.length),
});
export type CampaignM1Input = z.infer<typeof campaignM1InputSchema>;
/** Creation (and preview) also name the organization; it cannot change afterwards. */
export const campaignCreateSchema = campaignM1InputSchema.extend({ organizationId: objectIdSchema });


// ---------- Participants (public landing)
export const campaignSlugSchema = z.string().regex(/^[a-z2-9]{10}$/, 'INVALID_SLUG');
export const accessCodeInputSchema = z.object({ code: z.string().min(1).max(40) });

/** Invitation link `/i/<token>` (32 random bytes, base64url). */
export const invitationTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{20,200}$/, 'INVALID_TOKEN');
/** The participant starts (or resumes) after reading the notice and choosing a language. */
export const interviewStartSchema = z.object({ language: languageSchema, acceptNotice: z.literal(true) });
export const interviewAnswerSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('options'), questionCode: z.string().min(1).max(20), optionCodes: z.array(z.string().min(1).max(40)).min(1).max(20), freeText: z.string().max(2000).nullable().optional() }),
  z.object({ kind: z.literal('abstain'), questionCode: z.string().min(1).max(20) }),
  z.object({ kind: z.literal('text'), questionCode: z.string().min(1).max(20), text: z.string().max(2000) }),
]);
export type InterviewAnswerInput = z.infer<typeof interviewAnswerSchema>;
/** Window extension: new closing date (local). */
export const windowExtensionSchema = z.object({ closeDate: isoDateSchema, reason: z.string().trim().max(500).optional() });

/** The auditor's decision on an answer sent to review (cambios 4). */
export const answerReviewSchema = z.object({
  decision: z.enum(REVIEW_DECISIONS),
  optionCodes: z.array(z.string().regex(/^[A-Z0-9_]{1,40}$/)).max(20).default([]),
  note: z.string().trim().max(1000).optional(),
});
export type AnswerReviewInput = z.infer<typeof answerReviewSchema>;
/** The auditor corrects the anonymized version of a comment (cambios 5, decision 101). */
export const commentEditSchema = z.object({ text: z.string().trim().min(1).max(5000) });
/** Anonymize the comments still without anonymization, or all of them again. */
export const anonymizeQuerySchema = z.object({ all: z.enum(['true', 'false']).default('false') });
/** The auditor's version of the 7.3 synthesis (decision 102). */
export const synthesisEditSchema = z.object({ text: z.string().trim().min(1).max(20000) });

export const reviewListQuerySchema = z.object({ state: z.enum(['pending', 'reviewed', 'all']).default('pending') });

export const sampleUploadQuerySchema = z.object({ mode: z.enum(['replace', 'append']).default('replace') });
export const fileFormatQuerySchema = z.object({ format: z.enum(['xlsx', 'csv']).default('xlsx') });

// ---------- Lists (search, sort and pagination)
export const PAGE_SIZES = [10, 25, 50, 100] as const;
const listQueryBase = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce
    .number()
    .int()
    .refine((n) => (PAGE_SIZES as readonly number[]).includes(n), 'INVALID_PAGE_SIZE')
    .default(25),
  dir: z.enum(['asc', 'desc']).optional(),
});

/** Superadmins' organization list. `auditEntityId=none` = organizations without an audit entity. */
export const organizationListQuerySchema = listQueryBase.extend({
  sort: z.enum(['name', 'country', 'status', 'createdAt']).default('name'),
  auditEntityId: z.union([objectIdSchema, z.literal('none')]).optional(),
  status: z.enum(ENTITY_STATUSES).optional(),
});
/** Organizations assigned to a coordinator or an auditor. */
export const assignedOrganizationListQuerySchema = listQueryBase.extend({
  sort: z.enum(['name', 'country']).default('name'),
});

/** Status filter: one status, or the `open` / `closed` groups (closed = report generated or cancelled). */
export const CAMPAIGN_STATUS_FILTERS = ['open', 'closed', ...CAMPAIGN_STATUSES] as const;
export const campaignListQuerySchema = listQueryBase.extend({
  sort: z.enum(['createdAt', 'reference', 'organization', 'interviewStartDate', 'status']).default('createdAt'),
  status: z.enum(CAMPAIGN_STATUS_FILTERS).optional(),
  organizationId: objectIdSchema.optional(),
});
