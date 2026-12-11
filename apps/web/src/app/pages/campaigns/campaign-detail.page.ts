import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiService, toApiFailure } from '../../core/api.service';
import type { CampaignDto, CampaignStatus, SampleError, SampleSummary, SendingStateDto } from '../../core/models';
import { NotifyService } from '../../core/notify.service';
import { NoAccessComponent } from '../../shared/no-access.component';
import { TzDatePipe } from '../../shared/tz-date.pipe';
import { CampaignProgressComponent } from './campaign-progress.component';
import { CampaignSendingComponent } from './campaign-sending.component';

const EDITABLE: CampaignStatus[] = ['borrador', 'muestra_cargada'];

@Component({
  selector: 'app-campaign-detail',
  imports: [RouterLink, MatButtonModule, MatProgressBarModule, TranslatePipe, TzDatePipe, NoAccessComponent, CampaignProgressComponent, CampaignSendingComponent],
  template: `
    @if (noAccess()) { <app-no-access /> }
    @if (campaign(); as c) {
      <div class="page-header">
        <div class="titles">
          <a class="back-link" routerLink="/campaigns">← {{ 'campaigns.title' | translate }}</a>
          <div class="eyebrow keep-case">{{ orgName() }}</div>
          <h1 class="keep-case">{{ c.reference || orgName() }}</h1>
          <div><span class="chip solid" data-testid="campaign-status">{{ 'campaignStatus.' + c.status | translate }}</span></div>
        </div>
        <div class="row-actions">
          @if (canManage() && editable()) {
            <a mat-stroked-button [routerLink]="['/campaigns', c.id, 'edit']">{{ 'common.edit' | translate }}</a>
          }
        </div>
      </div>
      @if (sending()?.state === 'pending') {
        <div class="alert warn" role="status" data-testid="sending-pending-notice">
          {{ (status() === 'muestra_cargada' ? 'sending.pendingTop' : 'sending.pendingTopAppend') | translate }}
          <a href="#sending" (click)="toSending($event)">{{ 'sending.goToSave' | translate }}</a>
        </div>
      } @else if (status() === 'muestra_cargada' && c.window) {
        <div class="alert info" role="status" data-testid="scheduled-notice">{{ 'campaigns.scheduledHint' | translate: { opens: (c.window.opensAt | tzDate: c.window.timeZone) } }}</div>
      }
      @if (c.access === 'aggregate') {
        <div class="alert info" role="status" data-testid="aggregate-notice">{{ 'campaigns.aggregateHint' | translate }}</div>
      }

      <!-- Key figures first (QA 4.4): the sample against the minimum and the maximum. -->
      <div class="stats" data-testid="key-figures">
        <div class="stat"><span class="value" data-testid="campaign-sample-size">{{ c.sampleSize }}</span><span class="label">{{ 'campaigns.sampleSize' | translate }}</span></div>
        @if (summary(); as s) {
          <div class="stat"><span class="value" data-testid="sample-with-email">{{ s.withEmail }}</span><span class="label">{{ 'sample.withEmail' | translate }}</span></div>
          <div class="stat"><span class="value" data-testid="sample-no-email">{{ s.noEmail }}</span><span class="label">{{ 'sample.noEmail' | translate }}</span></div>
        }
        <div class="stat">
          <span class="value" data-testid="campaign-minimum">{{ c.sampling?.minimum ?? '—' }}</span>
          <span class="label">{{ 'campaigns.minimum' | translate }}</span>
          @if (c.sampling) { <span class="meta">{{ 'campaignForm.bracket' | translate: { min: c.sampling.bracket.min, max: c.sampling.bracket.max ?? '∞' } }}</span> }
        </div>
        <div class="stat">
          <span class="value" data-testid="campaign-maximum">{{ c.sampling?.maximum ?? '—' }}</span>
          <span class="label">{{ 'campaigns.maximum' | translate }}</span>
          <span class="meta">{{ 'campaigns.maximumHintShort' | translate }}</span>
        </div>
      </div>
      @if (c.sampling?.maximum && c.sampleSize > 0 && c.sampling!.maximum! > c.sampleSize && c.m1Config.maxCompleted) {
        <div class="alert warn" role="status" data-testid="maximum-above-sample">{{ 'campaigns.maximumAboveSample' | translate: { max: c.sampling!.maximum, n: c.sampleSize } }}</div>
      }

      <div class="numbered">
        <div class="grid-2 top">
          <section class="card">
            <h2 class="section-title">{{ 'campaignForm.data' | translate }}</h2>
            <dl class="kv">
              <div><dt>{{ 'campaignForm.scopeSize' | translate }}</dt><dd data-testid="campaign-scope">{{ c.m1Config.scopeSize }}</dd></div>
              <div><dt>{{ 'campaigns.interviewStartDate' | translate }}</dt><dd>{{ c.m1Config.interviewStartDate | tzDate: 'UTC' : 'date' }}</dd></div>
              <div><dt>{{ 'campaignForm.norm' | translate }}</dt><dd>efr {{ c.m1Config.norm }}</dd></div>
              <div><dt>{{ 'campaigns.auditType' | translate }}</dt><dd>{{ 'auditTypes.' + c.m1Config.auditType | translate }}</dd></div>
              <div><dt>{{ 'campaigns.wellbeing' | translate }}</dt><dd data-testid="campaign-wellbeing">{{ (c.m1Config.wellbeing ? 'common.yes' : 'common.no') | translate }}</dd></div>
              <div><dt>{{ 'campaignForm.excellence' | translate }}</dt><dd>{{ (c.m1Config.excellence ? 'common.yes' : 'common.no') | translate }}</dd></div>
              <div><dt>{{ 'campaignForm.efrManager' | translate }}</dt><dd>{{ c.m1Config.efrManagerName || '—' }}</dd></div>
              <div><dt>{{ 'campaigns.offeredLanguages' | translate }}</dt><dd>@for (l of c.questionnaire?.offeredLanguages ?? []; track l) { <span class="chip">{{ 'lang.' + l | translate }}</span> }</dd></div>
              <div><dt>{{ 'campaigns.questionnaire' | translate }}</dt><dd>{{ 'campaigns.questionnaireVersion' | translate: { v: c.questionnaire?.version } }}@if (c.sampling) { · {{ 'campaigns.tableVersion' | translate: { v: c.sampling.tableVersion } }} }</dd></div>
            </dl>
          </section>
          <section class="card">
            <h2 class="section-title">{{ 'campaigns.window' | translate }}</h2>
            @if (c.window; as w) {
              <dl class="kv">
                <div><dt>{{ 'campaigns.opens' | translate }}</dt><dd data-testid="campaign-opens">{{ w.opensAt | tzDate: w.timeZone }}</dd></div>
                <div><dt>{{ 'campaigns.closes' | translate }}</dt><dd data-testid="campaign-closes">{{ w.closesAt | tzDate: w.timeZone }}</dd></div>
                @for (e of w.extensions ?? []; track e.at) {
                  <div data-testid="campaign-extension">
                    <dt>{{ 'campaigns.extension' | translate }}</dt>
                    <dd>{{ 'campaigns.extensionText' | translate: { from: (e.from | tzDate: 'UTC' : 'date'), to: (e.to | tzDate: 'UTC' : 'date') } }}@if (e.reason) { · {{ e.reason }} }</dd>
                  </div>
                }
                @for (r of w.reminders; track r.businessDay) {
                  <div><dt>{{ 'campaigns.reminderDay' | translate: { n: r.businessDay } }}</dt><dd>{{ r.sendAt | tzDate: w.timeZone }}</dd></div>
                }
              </dl>
              <p class="note days tech">{{ w.businessDays.join(' · ') }}</p>
            }
            <h3>{{ 'campaigns.questions' | translate }}</h3>
            <div class="q-chips">
              @for (q of c.activatedQuestions; track q.code) {
                <span class="chip" [class.neutral]="q.state === 'inactive'" [class.warn]="q.state === 'conditional'" [title]="'questionStates.' + q.state | translate">{{ q.code }}</span>
              }
            </div>
            <div class="legend note">
              <span class="chip">{{ 'questionStates.active' | translate }}</span>
              <span class="chip warn">{{ 'questionStates.conditional' | translate }}</span>
              <span class="chip neutral">{{ 'questionStates.inactive' | translate }}</span>
            </div>
          </section>
        </div>

        @if (canManage()) {
          <section class="card alt" data-testid="sample-section">
            <div class="section-head">
              <h2 class="section-title">{{ 'sample.title' | translate }}</h2>
              <div class="row-actions">
                @if (sampleMode(); as mode) {
                  <input #fileInput id="sample-file" class="file-input" type="file" accept=".xlsx,.csv" (change)="upload($event, mode)" data-testid="sample-file" [disabled]="uploading()" />
                  <button mat-flat-button type="button" (click)="fileInput.click()" [disabled]="uploading()" data-testid="sample-upload">
                    {{ (mode === 'append' ? 'sample.actionAppend' : (c.sampleSize ? 'sample.actionReplace' : 'sample.actionUpload')) | translate }}
                  </button>
                }
                @if (summary()?.noEmail) {
                  <button mat-stroked-button (click)="download('/campaigns/' + c.id + '/access-codes?format=xlsx')" [title]="'sample.codesHelpShort' | translate" data-testid="download-codes">{{ 'sample.codesN' | translate: { n: summary()!.noEmail } }}</button>
                  <button mat-button (click)="download('/campaigns/' + c.id + '/access-codes?format=csv')">csv</button>
                }
              </div>
            </div>
            <p class="note file-note">
              {{ 'sample.fileHintShort' | translate }}
              <a href="" (click)="$event.preventDefault(); download('/campaigns/sample-template?format=xlsx')">Excel</a> ·
              <a href="" (click)="$event.preventDefault(); download('/campaigns/sample-template?format=csv')">CSV</a>
            </p>
            @if (!c.sampleSize) { <p class="intro">{{ 'sample.intro' | translate }}</p> }
            @if (sampleMode() === 'append') { <p class="intro" data-testid="append-hint">{{ 'sample.appendHint' | translate }}</p> }
            @if (summary()?.noEmail) { <p class="note">{{ 'sample.codesHelpShort' | translate }}</p> }
            @if (uploading()) { <mat-progress-bar mode="indeterminate" /> }

            @if (lastUpload(); as u) {
              <div class="alert success" role="status" data-testid="sample-upload-result">
                @if (u.mode === 'append') {
                  <strong>{{ (u.added === 1 ? 'sample.addedOne' : 'sample.addedN') | translate: { n: u.added } }}</strong>
                  @if (u.already) { · {{ (u.already === 1 ? 'sample.alreadyOne' : 'sample.alreadyN') | translate: { n: u.already } }} }
                  <br />{{ 'sample.addedWait' | translate }}
                } @else {
                  <strong>{{ 'sample.loadedN' | translate: { n: u.added } }}</strong>
                }
              </div>
            }

            @if (errors().length) {
              <div class="alert error" role="alert" data-testid="sample-errors">
                <strong data-testid="sample-errors-summary">{{ 'sample.errorsSummary' | translate: { errors: (errors().length === 1 ? 'sample.errorsOne' : 'sample.errorsN') | translate: { n: errors().length }, rows: (errorRows() === 1 ? 'sample.rowsOne' : 'sample.rowsN') | translate: { n: errorRows() } } }}</strong>
                <div class="table-wrap">
                  <table class="simple-table errors-table">
                    <thead><tr><th>{{ 'sample.row' | translate }}</th><th>{{ 'sample.column' | translate }}</th><th>{{ 'sample.value' | translate }}</th><th>{{ 'sample.problem' | translate }}</th><th>{{ 'sample.fix' | translate }}</th></tr></thead>
                    <tbody>
                      @for (e of errors(); track $index) {
                        <tr>
                          <td class="tech">{{ e.row }}</td>
                          <td class="tech">{{ e.column ?? '—' }}</td>
                          <td class="tech found">{{ e.value ?? '—' }}</td>
                          <td>{{ 'sampleErrors.' + e.code | translate: { firstRow: e.firstRow, limit: e.limit } }}</td>
                          <td>{{ 'sampleFixes.' + e.code | translate: { allowed: e.allowed?.join(', ') } }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              </div>
            }

            @if (summary(); as s) {
              @for (a of s.alerts; track a) {
                <div class="alert warn" role="status" data-testid="sample-alert">{{ 'sampleAlerts.' + a | translate: { minimum: s.minimum, total: s.total } }}</div>
              }
              @if (s.smallGroups.length) {
                <div class="alert warn">{{ 'sample.smallGroups' | translate }}
                  @for (g of s.smallGroups; track g.field + g.value) { <span class="chip">{{ 'demographics.' + g.field | translate }}: {{ g.value }} ({{ g.count }})</span> }
                </div>
              }
              @if (s.total > 0) {
                <details class="dist" open>
                  <summary>{{ 'sample.distribution' | translate }}</summary>
                  <div class="dist-grid">
                    @for (t of distributionTables(); track t.key) {
                      <table class="compact" [attr.data-testid]="t.testId">
                        <thead><tr><th>{{ 'demographics.' + t.key | translate }}</th><th class="num">n</th></tr></thead>
                        <tbody>@for (v of t.items; track v.value) { <tr><td>{{ v.value }}</td><td class="num">{{ v.count }}</td></tr> }</tbody>
                      </table>
                    }
                  </div>
                </details>
              }
            }
          </section>
        }

        @if (canManage() && c.status !== 'borrador') {
          <app-campaign-sending [campaign]="c" (stateChange)="sending.set($event)" />
        }

        @if (launched()) {
          <app-campaign-progress [campaign]="c" (changed)="campaign.set($event)" />
        }

        @if (launched() && (c.access === 'manage' || c.access === 'supervise')) {
          <section class="card" data-testid="results-section">
            <h2 class="section-title">{{ 'results.sectionTitle' | translate }}</h2>
            <p class="muted">{{ 'results.sectionHint' | translate }}</p>
            <div class="row-actions">
              <a mat-flat-button [routerLink]="['/campaigns', c.id, 'results']" data-testid="open-results">{{ 'results.title' | translate }}</a>
              <a mat-stroked-button [routerLink]="['/campaigns', c.id, 'review']" data-testid="open-review">{{ 'review.title' | translate }}</a>
              <a mat-stroked-button [routerLink]="['/campaigns', c.id, 'responses']" data-testid="open-responses">{{ 'responses.title' | translate }}</a>
              <a mat-stroked-button [routerLink]="['/campaigns', c.id, 'report']" data-testid="open-report">{{ 'report.title' | translate }}</a>
            </div>
          </section>
        }

        <section class="card">
          <h2 class="section-title">{{ 'campaigns.history' | translate }}</h2>
          <ol class="history">
            @for (h of c.statusHistory; track $index) {
              <li>
                <span class="when">{{ h.at | tzDate: (c.window?.timeZone ?? 'UTC') }}</span>
                <span>{{ h.from ? ('campaignStatus.' + h.from | translate) + ' → ' : '' }}<strong>{{ 'campaignStatus.' + h.to | translate }}</strong>
                  @if (h.reason) { · {{ 'historyReasons.' + h.reason | translate }} }</span>
              </li>
            }
          </ol>
        </section>
      </div>
    }
  `,
  styles: `
    .top { gap: 24px; margin-bottom: 0; }
    .top .card { margin-bottom: 24px; }
    .kv dt { color: var(--efr-gray-dark); }
    .kv dd { font-weight: 700; }
    h3 { margin: 28px 0 12px; }
    .days { margin: 12px 0 0; }
    .q-chips, .legend { display: flex; flex-wrap: wrap; gap: 6px; }
    .legend { margin-top: 12px; }
    .section-head { display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
    .section-head .section-title { margin: 0; }
    .file-note { margin: 8px 0 16px; }
    .intro { margin: 0 0 12px; max-width: 720px; }
    .file-input { position: absolute; width: 1px; height: 1px; opacity: 0; overflow: hidden; pointer-events: none; }
    .alert { margin-top: 12px; }
    .errors-table .found { color: var(--efr-orange); font-weight: 700; word-break: break-all; }
    .dist { margin-top: 20px; }
    .dist summary { cursor: pointer; font-weight: 700; margin-bottom: 12px; }
    .dist-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px; align-items: start; }
    .compact { width: 100%; border-collapse: collapse; font-size: 14px; }
    .compact th { text-align: left; font-weight: 700; padding: 6px 0; border-bottom: 1px solid var(--efr-border-strong); }
    .compact td { padding: 5px 0; border-bottom: 1px solid var(--efr-border); }
    .compact .num { text-align: right; font-weight: 700; color: var(--efr-orange); }
    .history { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--efr-border); font-size: 15px; }
    .history li { display: grid; grid-template-columns: minmax(0, 260px) minmax(0, 1fr); gap: 16px; padding: 14px 0; border-bottom: 1px solid var(--efr-border); }
    .when { color: var(--efr-gray-dark); font-size: 14px; }
    @media (max-width: 720px) { .history li { grid-template-columns: 1fr; gap: 2px; } }
  `,
})
export class CampaignDetailPage implements OnInit {
  readonly id = input.required<string>();
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotifyService);

  readonly campaign = signal<CampaignDto | null>(null);
  readonly orgName = signal<string>('');
  readonly summary = signal<SampleSummary | null>(null);
  /** Not found or not the user's (QA 8.2). */
  readonly noAccess = signal(false);
  readonly errors = signal<SampleError[]>([]);
  readonly uploading = signal(false);
  /** What the last upload did (QA 5.4): in append mode, people added and people already in the sample. */
  readonly lastUpload = signal<{ mode: 'replace' | 'append'; added: number; already: number } | null>(null);
  /** Distinct rows with errors, for the summary «3 errores en 2 filas» (QA 4.3). */
  readonly errorRows = computed(() => new Set(this.errors().map((e) => e.row)).size);
  readonly distributionTables = computed(() => {
    const s = this.summary();
    if (!s) return [];
    return [
      { key: 'sex', testId: 'distinct-sex', items: s.distribution.sex },
      { key: 'ageBand', testId: 'distinct-age', items: s.distribution.ageBand },
      { key: 'workCenter', testId: 'distinct-workcenter', items: s.distinctValues.workCenter },
      { key: 'jobType', testId: 'distinct-jobtype', items: s.distinctValues.jobType },
    ];
  });
  /** Sends pending the auditor's «Guardar» (decision 107): the notice at the top points to the button. */
  readonly sending = signal<SendingStateDto | null>(null);

  /** Lead auditor: configuration, sample and codes. The access level comes from the API. */
  readonly canManage = computed(() => this.campaign()?.access === 'manage');
  readonly status = computed(() => this.campaign()?.status);
  readonly editable = computed(() => EDITABLE.includes(this.status()!));
  /** Once the window has opened, the progress panel is shown. */
  readonly launched = computed(() => !EDITABLE.includes(this.status()!) && this.status() !== 'cancelada');
  readonly sampleMode = computed<'replace' | 'append' | null>(() => {
    const s = this.status();
    if (!s) return null;
    if (EDITABLE.includes(s)) return 'replace';
    if (s === 'envios_activos' || s === 'en_curso') return 'append';
    return null;
  });

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  private async load(): Promise<void> {
    try {
      const res = await this.api.get<{ campaign: CampaignDto; organization: { name: string } }>(`/campaigns/${this.id()}`);
      this.campaign.set(res.campaign);
      this.orgName.set(res.organization.name);
      if (this.canManage()) this.summary.set(await this.api.get<SampleSummary>(`/campaigns/${this.id()}/sample/summary`));
    } catch (e) {
      const status = toApiFailure(e).status;
      if (!this.campaign() && (status === 404 || status === 403 || status === 400)) this.noAccess.set(true);
      else this.notify.error(e);
    }
  }

  async upload(event: Event, mode: 'replace' | 'append'): Promise<void> {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    if (!file) return;
    this.uploading.set(true);
    this.errors.set([]);
    this.lastUpload.set(null);
    try {
      const res = await this.api.upload<{ stats: { total: number; alreadyInSample: number } }>(`/campaigns/${this.id()}/sample?mode=${mode}`, file);
      this.lastUpload.set({ mode, added: res.stats.total, already: res.stats.alreadyInSample });
      await this.load();
    } catch (e) {
      const f = toApiFailure(e);
      const errs = (f.details as { errors?: SampleError[] })?.errors;
      if (errs) this.errors.set(errs);
      else this.notify.error(e);
    } finally {
      this.uploading.set(false);
      inputEl.value = '';
    }
  }

  toSending(event: Event): void {
    event.preventDefault();
    document.getElementById('sending')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async download(url: string): Promise<void> {
    try {
      await this.api.download(url);
    } catch (e) {
      this.notify.error(e);
    }
  }
}
