import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { I18nService } from '../../core/i18n.service';
import type { LlmPricing, TechnicalPanelDto } from '../../core/models';
import { NotifyService } from '../../core/notify.service';

const REASONS = ['question', 'confirm', 'ambiguous', 'off_topic', 'unknown'] as const;
const KINDS = ['classify', 'follow_up', 'phrase', 'anonymize', 'summarize'] as const;

/**
 * Technical panel (cambios 5 · componente 9): how the interviews and the AI behave against the acceptance
 * criteria (completed/started ≥ 80 %, median ≤ 10 min, answers sent to review ≤ 10 %), and the estimated AI cost.
 * Counts only: no answers, no comments, no people. Superadmins; only SUPERADMIN_BUMII changes the prices.
 */
@Component({
  selector: 'app-technical-panel',
  imports: [FormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatInputModule, TranslatePipe],
  template: `
    <div class="page-header">
      <div class="titles">
        <div class="eyebrow">{{ 'technical.eyebrow' | translate }}</div>
        <h1>{{ 'technical.title' | translate }}</h1>
      </div>
    </div>
    @if (panel(); as p) {
      <p class="muted">{{ 'technical.intro' | translate }}</p>
      @if (p.estimatedTokens) { <div class="alert info" role="note" data-testid="tech-estimated">{{ 'technical.estimated' | translate: { provider: p.provider } }}</div> }

      <section class="card" data-testid="tech-total">
        <h2 class="section-title">{{ 'technical.total' | translate }}</h2>
        <div class="stats">
          <div class="stat">
            <span class="value" data-testid="tech-completion">{{ pct(p.total.completionRate) }}</span>
            <span class="label">{{ 'technical.completionRate' | translate: { done: p.total.completed, started: p.total.started } }}</span>
            <span [class]="badgeClass(p.total.criteria.completionRate)">{{ badge(p.total.criteria.completionRate) | translate }} · {{ 'technical.targetCompletion' | translate }}</span>
          </div>
          <div class="stat">
            <span class="value" data-testid="tech-median">{{ num(p.total.medianMinutes) }}</span>
            <span class="label">{{ 'technical.medianMinutes' | translate }}</span>
            <span [class]="badgeClass(p.total.criteria.medianMinutes)">{{ badge(p.total.criteria.medianMinutes) | translate }} · {{ 'technical.targetMedian' | translate }}</span>
          </div>
          <div class="stat">
            <span class="value" data-testid="tech-review">{{ pct(p.total.reviewRate) }}</span>
            <span class="label">{{ 'technical.reviewRate' | translate: { n: p.total.sentToReview, of: p.total.closedAnswers } }}</span>
            <span [class]="badgeClass(p.total.criteria.reviewRate)">{{ badge(p.total.criteria.reviewRate) | translate }} · {{ 'technical.targetReview' | translate }}</span>
          </div>
          <div class="stat">
            <span class="value">{{ num(p.total.followUps.perInterview) }}</span>
            <span class="label">{{ 'technical.followUpsPerInterview' | translate: { n: p.total.followUps.total } }}</span>
          </div>
          <div class="stat">
            <span class="value small" data-testid="tech-cost">{{ money(p.total.llm.costPerCompleted, p.pricing.currency) }}</span>
            <span class="label">{{ 'technical.costPerInterview' | translate: { total: money(p.total.llm.cost, p.pricing.currency) } }}</span>
          </div>
          <div class="stat">
            <span class="value small">{{ p.total.llm.calls }}</span>
            <span class="label">{{ 'technical.calls' | translate: { failed: p.total.llm.failed, tin: p.total.llm.inputTokens, tout: p.total.llm.outputTokens } }}</span>
          </div>
        </div>
        <div class="grid-2">
          <div class="table-wrap">
            <table class="simple-table">
              <thead><tr><th>{{ 'technical.reason' | translate }}</th><th class="num">{{ 'technical.followUps' | translate }}</th></tr></thead>
              <tbody>@for (r of reasons; track r) { <tr><td>{{ 'technical.reasons.' + r | translate }}</td><td class="num">{{ p.total.followUps.byReason[r] }}</td></tr> }</tbody>
            </table>
          </div>
          <div class="table-wrap">
            <table class="simple-table">
              <thead><tr><th>{{ 'technical.kind' | translate }}</th><th class="num">{{ 'technical.callsShort' | translate }}</th></tr></thead>
              <tbody>@for (k of kinds; track k) { <tr><td>{{ 'technical.kinds.' + k | translate }}</td><td class="num">{{ p.total.llm.byKind[k] }}</td></tr> }</tbody>
            </table>
          </div>
        </div>
      </section>

      <section class="card" data-testid="tech-campaigns">
        <h2 class="section-title">{{ 'technical.byAudit' | translate }}</h2>
        @if (!p.campaigns.length) {
          <p class="muted">{{ 'technical.noData' | translate }}</p>
        } @else {
          <div class="table-wrap">
            <table class="simple-table dense">
              <thead>
                <tr>
                  <th>{{ 'technical.audit' | translate }}</th>
                  <th>{{ 'technical.status' | translate }}</th>
                  <th class="num">{{ 'technical.invited' | translate }}</th>
                  <th class="num">{{ 'technical.started' | translate }}</th>
                  <th class="num">{{ 'technical.completed' | translate }}</th>
                  <th class="num">{{ 'technical.colCompletion' | translate }}</th>
                  <th class="num">{{ 'technical.colMedian' | translate }}</th>
                  <th class="num">{{ 'technical.colFollowUps' | translate }}</th>
                  <th class="num">{{ 'technical.colReview' | translate }}</th>
                  <th class="num">{{ 'technical.callsShort' | translate }}</th>
                  <th class="num">{{ 'technical.colCost' | translate }}</th>
                </tr>
              </thead>
              <tbody>
                @for (c of p.campaigns; track c.id) {
                  <tr data-testid="tech-row">
                    <td><a [routerLink]="['/campaigns', c.id]">{{ c.organizationName }}</a><div class="muted small">{{ c.reference ?? '—' }} · {{ c.auditEntityName ?? '—' }}</div></td>
                    <td>{{ 'campaignStatus.' + c.status | translate }}</td>
                    <td class="num">{{ c.metrics.invited }}</td>
                    <td class="num">{{ c.metrics.started }}</td>
                    <td class="num">{{ c.metrics.completed }}</td>
                    <td class="num" [class.miss]="c.metrics.criteria.completionRate === false">{{ pct(c.metrics.completionRate) }}</td>
                    <td class="num" [class.miss]="c.metrics.criteria.medianMinutes === false">{{ num(c.metrics.medianMinutes) }}</td>
                    <td class="num">{{ num(c.metrics.followUps.perInterview) }}</td>
                    <td class="num" [class.miss]="c.metrics.criteria.reviewRate === false">{{ pct(c.metrics.reviewRate) }}</td>
                    <td class="num">{{ c.metrics.llm.calls }}@if (c.metrics.llm.failed) { <span class="miss"> ({{ c.metrics.llm.failed }})</span> }</td>
                    <td class="num">{{ money(c.metrics.llm.costPerCompleted, p.pricing.currency) }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <p class="note">{{ 'technical.tableNote' | translate }}</p>
        }
      </section>

      <section class="card" data-testid="tech-pricing">
        <h2 class="section-title">{{ 'technical.pricing' | translate }}</h2>
        <p class="muted">{{ 'technical.pricingHint' | translate }}</p>
        @if (canEditPricing()) {
          <div class="grid-3">
            <mat-form-field appearance="outline"><mat-label>{{ 'technical.inputPrice' | translate }}</mat-label><input matInput type="number" min="0" step="0.01" [(ngModel)]="pricing.inputPerMillion" /></mat-form-field>
            <mat-form-field appearance="outline"><mat-label>{{ 'technical.outputPrice' | translate }}</mat-label><input matInput type="number" min="0" step="0.01" [(ngModel)]="pricing.outputPerMillion" /></mat-form-field>
            <mat-form-field appearance="outline"><mat-label>{{ 'technical.currency' | translate }}</mat-label><input matInput maxlength="3" [(ngModel)]="pricing.currency" /></mat-form-field>
          </div>
          <button mat-flat-button type="button" (click)="savePricing()" data-testid="tech-pricing-save">{{ 'common.save' | translate }}</button>
        } @else {
          <p>{{ 'technical.pricingValue' | translate: { input: p.pricing.inputPerMillion, output: p.pricing.outputPerMillion, currency: p.pricing.currency } }}</p>
        }
      </section>
    }
  `,
  styles: `
    .num { text-align: right !important; white-space: nowrap; }
    .dense th, .dense td { padding: 10px 10px 10px 0; font-size: 13px; }
    .small { font-size: 12px; }
    .miss { color: var(--efr-error); font-weight: 700; }
    .note { font-size: 13px; color: var(--efr-gray-mid); }
    .stat .chip { align-self: flex-start; white-space: normal; }
    .grid-3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; }
  `,
})
export class TechnicalPanelPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotifyService);
  private readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  readonly panel = signal<TechnicalPanelDto | null>(null);
  readonly reasons = REASONS;
  readonly kinds = KINDS;
  readonly canEditPricing = computed(() => this.auth.user()?.role === 'SUPERADMIN_BUMII');
  pricing: LlmPricing = { inputPerMillion: 0, outputPerMillion: 0, currency: 'USD' };

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  private async load(): Promise<void> {
    try {
      const p = await this.api.get<TechnicalPanelDto>('/technical/panel');
      this.panel.set(p);
      this.pricing = { ...p.pricing };
    } catch (e) {
      this.notify.error(e);
    }
  }

  async savePricing(): Promise<void> {
    try {
      await this.api.put('/config/settings', {
        llmPricing: { inputPerMillion: Number(this.pricing.inputPerMillion), outputPerMillion: Number(this.pricing.outputPerMillion), currency: this.pricing.currency.trim().toUpperCase() },
      });
      this.notify.ok('common.saved');
      await this.load();
    } catch (e) {
      this.notify.error(e);
    }
  }

  badge(ok: boolean | null): string {
    return ok === null ? 'technical.noDataShort' : ok ? 'technical.meets' : 'technical.misses';
  }

  badgeClass(ok: boolean | null): string {
    return ok === null ? 'chip neutral' : ok ? 'chip solid' : 'chip error';
  }

  pct(v: number | null): string {
    return v === null ? '—' : `${v.toLocaleString(this.i18n.lang(), { maximumFractionDigits: 1 })} %`;
  }

  num(v: number | null): string {
    return v === null ? '—' : v.toLocaleString(this.i18n.lang(), { maximumFractionDigits: 2 });
  }

  money(v: number | null, currency: string): string {
    if (v === null) return '—';
    try {
      return v.toLocaleString(this.i18n.lang(), { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 4 });
    } catch {
      return `${v} ${currency}`;
    }
  }
}
