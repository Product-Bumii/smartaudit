import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { NoAccessComponent } from '../../shared/no-access.component';
import { ApiService, toApiFailure } from '../../core/api.service';
import { I18nService } from '../../core/i18n.service';
import type { ReportStateDto } from '../../core/models';
import { NotifyService } from '../../core/notify.service';

/**
 * Synthesis of section 7.3 (cambios 5 · componente 6). The AI writes it from the calculated tables and the
 * anonymized comments; it stays «pendiente de contraste» until the auditor approves it. Every version is kept.
 * Figures not found in the tables are flagged by the API; the tables themselves are never edited here.
 */
@Component({
  selector: 'app-campaign-report',
  imports: [NoAccessComponent, RouterLink, MatButtonModule, TranslatePipe],
  template: `
    @if (noAccess()) { <app-no-access /> } @else {
    <div class="page-header">
      <div class="titles">
        <a class="back-link" [routerLink]="['/campaigns', id()]">← {{ 'results.backToAudit' | translate }}</a>
        <div class="eyebrow">{{ 'report.eyebrow' | translate }}</div>
        <h1>{{ 'report.title' | translate }}</h1>
      </div>
      @if (!denied()) {
        <div class="row-actions">
          <a mat-stroked-button [routerLink]="['/campaigns', id(), 'results']">{{ 'review.goResults' | translate }}</a>
          <button mat-stroked-button type="button" (click)="downloadExcel()" data-testid="report-excel">{{ 'report.downloadExcel' | translate }}</button>
        </div>
      }
    </div>
    @if (denied()) { <div class="alert info" role="status" data-testid="report-denied">{{ 'results.denied' | translate }}</div> }

    @if (state(); as s) {
      <p class="muted">{{ 'report.intro' | translate }}</p>

      @switch (s.blockedBy) {
        @case ('PENDING_REVIEW') {
          <div class="alert warn" role="status" data-testid="report-blocked">
            {{ 'report.blockedPending' | translate: { n: s.pendingReview } }}
            <a [routerLink]="['/campaigns', id(), 'review']">{{ 'results.goReview' | translate }}</a>
          </div>
        }
        @case ('NO_COMPLETED_INTERVIEWS') { <div class="alert info" role="status" data-testid="report-blocked">{{ 'report.blockedNone' | translate }}</div> }
        @case ('REPORT_ALREADY_GENERATED') { <div class="alert info" role="status" data-testid="report-blocked">{{ 'report.blockedGenerated' | translate }}</div> }
      }
      @if (s.pendingAnonymization > 0) {
        <div class="alert info" role="status" data-testid="report-anon">
          {{ 'report.pendingAnonymization' | translate: { n: s.pendingAnonymization } }}
          <a [routerLink]="['/campaigns', id(), 'responses']" fragment="comments">{{ 'anonymize.goComments' | translate }}</a>
        </div>
      }
      @if (s.campaignStatus === 'en_curso' && !s.blockedBy) { <div class="alert info" role="status">{{ 'report.stillRunning' | translate }}</div> }

      @if (!s.report) {
        <section class="card" data-testid="report-empty">
          <h2>{{ 'report.emptyTitle' | translate }}</h2>
          <p class="lead">{{ 'report.emptyText' | translate }}</p>
          <button mat-flat-button type="button" [disabled]="busy() || !!s.blockedBy" (click)="generate()" data-testid="report-generate">
            {{ (busy() ? 'report.generating' : 'report.generate') | translate }}
          </button>
        </section>
      } @else {
        @if (s.report; as r) {
          <section class="card" data-testid="report-card">
            <div class="head">
              @if (r.status === 'approved') {
                <span class="chip solid" data-testid="report-status">{{ 'report.approved' | translate }}</span>
                <span class="muted">{{ 'report.approvedBy' | translate: { by: r.approvedBy ?? '—', at: date(r.approvedAt) } }}</span>
              } @else {
                <span class="chip warn" data-testid="report-status">{{ 'report.pendingContrast' | translate }}</span>
              }
              <span class="muted meta">{{ 'report.meta' | translate: { v: r.version, at: date(r.generatedAt), model: r.model ?? '—', n: r.comments } }}</span>
            </div>

            @if (r.outdated) {
              <div class="alert warn" role="status" data-testid="report-outdated">{{ 'report.outdated' | translate }}</div>
            }
            @if (r.figureIssues.length) {
              <div class="alert warn" role="status" data-testid="report-figures">
                {{ 'report.figureIssues' | translate }} <strong>{{ r.figureIssues.join(' · ') }}</strong>
              </div>
            }

            <label class="label" for="synthesis">{{ 'report.textLabel' | translate }}</label>
            <textarea id="synthesis" rows="18" [value]="draft()" (input)="draft.set($any($event.target).value)" [disabled]="s.blockedBy === 'REPORT_ALREADY_GENERATED'" data-testid="report-text"></textarea>
            <p class="note">{{ 'report.figuresNote' | translate }}</p>

            <div class="row-actions">
              <button mat-stroked-button type="button" [disabled]="busy() || !dirty() || !draft().trim()" (click)="save()" data-testid="report-save">{{ 'report.save' | translate }}</button>
              <button mat-flat-button type="button" [disabled]="busy() || dirty() || r.outdated || r.status === 'approved' || !!s.blockedBy" (click)="approve()" data-testid="report-approve">{{ 'report.approve' | translate }}</button>
              <button mat-button type="button" [disabled]="busy() || !!s.blockedBy" (click)="generate()" data-testid="report-regenerate">{{ (busy() ? 'report.generating' : 'report.regenerate') | translate }}</button>
            </div>
            @if (dirty()) { <p class="note">{{ 'report.unsaved' | translate }}</p> }

            <details class="versions" data-testid="report-versions">
              <summary>{{ 'report.versions' | translate: { n: r.versions.length } }}</summary>
              <ol>
                @for (v of r.versions; track $index) {
                  <li>
                    <div class="muted">{{ (v.kind === 'ai' ? 'report.versionAi' : 'report.versionEdit') | translate: { at: date(v.at), by: v.by ?? '' } }}</div>
                    <p class="version-text">{{ v.text }}</p>
                  </li>
                }
              </ol>
            </details>
            @if (s.history.length > 1) {
              <p class="muted small">{{ 'report.history' | translate: { n: s.history.length } }}</p>
            }
          </section>
        }
      }
    }
    }
  `,
  styles: `
    .head { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin-bottom: 16px; }
    .head .meta { margin-left: auto; font-size: 13px; }
    .label { display: block; font-weight: 700; margin: 8px 0; }
    textarea { width: 100%; box-sizing: border-box; font: inherit; font-size: 15px; line-height: 1.6; padding: 12px; border: 1px solid var(--efr-border-strong); resize: vertical; }
    .note { font-size: 13px; color: var(--efr-gray-mid); margin: 8px 0 16px; }
    .versions { margin-top: 20px; }
    .versions summary { cursor: pointer; font-weight: 700; }
    .versions ol { padding-left: 20px; }
    .versions li { margin: 12px 0; }
    .version-text { white-space: pre-wrap; font-size: 14px; margin: 4px 0 0; }
    .small { font-size: 13px; }
  `,
})
export class CampaignReportPage implements OnInit {
  readonly id = input.required<string>();
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotifyService);
  private readonly i18n = inject(I18nService);
  readonly state = signal<ReportStateDto | null>(null);
  readonly draft = signal('');
  readonly busy = signal(false);
  readonly denied = signal(false);
  /** Not found or not the user's (QA 8.2). */
  readonly noAccess = signal(false);
  readonly dirty = computed(() => {
    const r = this.state()?.report;
    return !!r && this.draft().trim() !== r.text.trim();
  });

  async ngOnInit(): Promise<void> {
    try {
      this.apply(await this.api.get<ReportStateDto>(`/campaigns/${this.id()}/report`));
    } catch (e) {
      const status = toApiFailure(e).status;
      if (status === 403) this.denied.set(true);
      else if (status === 404 || status === 400) this.noAccess.set(true);
      else this.notify.error(e);
    }
  }

  private apply(s: ReportStateDto): void {
    this.state.set(s);
    this.draft.set(s.report?.text ?? '');
  }

  private async run(call: () => Promise<ReportStateDto>, ok: string): Promise<void> {
    this.busy.set(true);
    try {
      this.apply(await call());
      this.notify.ok(ok);
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }

  generate(): Promise<void> {
    if (this.state()?.report && !confirm(this.i18n.t('report.confirmRegenerate'))) return Promise.resolve();
    return this.run(() => this.api.post<ReportStateDto>(`/campaigns/${this.id()}/report/synthesis`), 'report.generated');
  }

  save(): Promise<void> {
    return this.run(() => this.api.put<ReportStateDto>(`/campaigns/${this.id()}/report/synthesis`, { text: this.draft().trim() }), 'common.saved');
  }

  approve(): Promise<void> {
    return this.run(() => this.api.post<ReportStateDto>(`/campaigns/${this.id()}/report/approve`), 'report.approvedOk');
  }

  async downloadExcel(): Promise<void> {
    try {
      await this.api.download(`/campaigns/${this.id()}/export/xlsx`);
    } catch (e) {
      this.notify.error(e);
    }
  }

  date(iso: string | null): string {
    return iso ? new Date(iso).toLocaleString(this.i18n.lang(), { dateStyle: 'medium', timeStyle: 'short' }) : '—';
  }
}
