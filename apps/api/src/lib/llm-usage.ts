/**
 * Records every AI call for the technical panel (cambios 5, decision 103): kind, model and tokens, never content.
 * A failure to record never breaks the interview or the report.
 */
import type { LlmCallMeta } from '@smartaudit/llm';
import type { LlmCallKind } from '@smartaudit/shared';
import type { AppContext } from '../context';
import { LlmUsageRecord } from '../models';

export async function recordLlmUsage(
  ctx: AppContext,
  entry: { campaignId: unknown; kind: LlmCallKind; ok: boolean; meta?: Partial<LlmCallMeta> | null },
): Promise<void> {
  try {
    await LlmUsageRecord.create({
      campaignId: entry.campaignId ?? null,
      kind: entry.kind,
      provider: ctx.llm.name,
      model: entry.meta?.model ?? null,
      inputTokens: entry.meta?.usage?.inputTokens ?? 0,
      outputTokens: entry.meta?.usage?.outputTokens ?? 0,
      estimated: entry.meta?.usage?.estimated ?? false,
      ok: entry.ok,
      at: ctx.now(),
    });
  } catch (err) {
    ctx.logger.warn({ err: (err as Error).message, kind: entry.kind }, 'llm usage not recorded');
  }
}

/** Runs one AI call and records it, whether it succeeds or fails (the error is rethrown). */
export async function metered<T extends Partial<LlmCallMeta>>(ctx: AppContext, campaignId: unknown, kind: LlmCallKind, call: () => Promise<T>): Promise<T> {
  try {
    const result = await call();
    await recordLlmUsage(ctx, { campaignId, kind, ok: true, meta: result });
    return result;
  } catch (err) {
    await recordLlmUsage(ctx, { campaignId, kind, ok: false });
    throw err;
  }
}
