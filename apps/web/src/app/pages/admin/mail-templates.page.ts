import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';
import { TranslatePipe } from '@ngx-translate/core';
import type { MailTemplateDto, MailTemplateIssueDto, MailTemplatePreviewDto, MailTemplateRevisionDto, MailTemplateTextDto } from '@smartaudit/shared';
import { ApiService, toApiFailure } from '../../core/api.service';
import { I18nService } from '../../core/i18n.service';
import { LANGS } from '../../core/models';
import { NotifyService } from '../../core/notify.service';
import { TzDatePipe } from '../../shared/tz-date.pipe';

const KEYS = ['magic_link', 'account_created', 'invitation', 'reminder'] as const;
const BUTTON = '{{button}}';

interface TestResult {
  ok: boolean;
  skipped?: boolean;
  error?: string;
}

/**
 * Configuración → Correos (superadmins, decision 106): edits the texts of the emails people receive, per email and
 * language. The checks and the preview come from the API (rules in @smartaudit/mail): only allowed variables, the
 * required ones kept, exactly one button. History of versions and «restore the original».
 */
@Component({
  selector: 'app-mail-templates',
  imports: [FormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, TranslatePipe, TzDatePipe],
  template: `
    <section class="card">
      <h2>{{ 'mailTemplates.title' | translate }}</h2>
      <p class="muted">{{ 'mailTemplates.help' | translate }}</p>
      <div class="pickers">
        <div class="segmented" role="group" [attr.aria-label]="'mailTemplates.email' | translate">
          @for (k of keys; track k) {
            <button type="button" [class.active]="key() === k" [attr.aria-pressed]="key() === k" (click)="pick(k, lang())" [attr.data-testid]="'mt-key-' + k">{{ 'mailTemplates.keys.' + k | translate }}</button>
          }
        </div>
        <div class="segmented" role="group" [attr.aria-label]="'mailTemplates.language' | translate">
          @for (l of langs; track l) {
            <button type="button" [class.active]="lang() === l" [attr.aria-pressed]="lang() === l" (click)="pick(key(), l)" [attr.data-testid]="'mt-lang-' + l">
              {{ l }}@if (isCustomized(key(), l)) {<span class="dot" [attr.title]="'mailTemplates.customized' | translate">•</span>}
            </button>
          }
        </div>
      </div>
      @if (current(); as c) {
        <p class="status" data-testid="mt-status">
          @if (c.customized) {
            <span class="chip solid">{{ 'mailTemplates.customized' | translate }}</span>
            {{ 'mailTemplates.versionBy' | translate: { version: c.version, by: c.updatedBy ?? '—' } }} · {{ c.updatedAt | tzDate: tz }}
          } @else {
            <span class="chip neutral">{{ 'mailTemplates.original' | translate }}</span>
            @if (c.version) { {{ 'mailTemplates.restoredBy' | translate: { by: c.updatedBy ?? '—' } }} · {{ c.updatedAt | tzDate: tz }} }
          }
        </p>
      }
    </section>

    @if (draft(); as d) {
      <div class="layout">
        <section class="card editor">
          <h3>{{ 'mailTemplates.text' | translate }}</h3>
          <mat-form-field appearance="outline" class="full">
            <mat-label>{{ 'mailTemplates.subject' | translate }}</mat-label>
            <input matInput [ngModel]="d.subject" (ngModelChange)="set('subject', $event)" (focus)="focusOn($event)" data-testid="mt-subject" />
          </mat-form-field>
          <mat-form-field appearance="outline" class="full">
            <mat-label>{{ 'mailTemplates.heading' | translate }}</mat-label>
            <input matInput [ngModel]="d.heading ?? ''" (ngModelChange)="set('heading', $event)" data-testid="mt-heading" />
          </mat-form-field>
          <p class="note hint">{{ 'mailTemplates.headingHint' | translate }}</p>

          <div class="paragraphs">
            @for (p of d.body; track $index; let i = $index, first = $first, last = $last) {
              <div class="paragraph" [class.button-row]="p === button">
                @if (p === button) {
                  <div class="button-box">
                    <div class="label">{{ 'mailTemplates.buttonParagraph' | translate }}</div>
                    <mat-form-field appearance="outline" class="full">
                      <mat-label>{{ 'mailTemplates.buttonText' | translate }}</mat-label>
                      <input matInput [ngModel]="d.button ?? ''" (ngModelChange)="set('button', $event)" data-testid="mt-button-text" />
                    </mat-form-field>
                  </div>
                } @else {
                  <mat-form-field appearance="outline" class="full">
                    <mat-label>{{ 'mailTemplates.paragraph' | translate: { n: i + 1 } }}</mat-label>
                    <textarea matInput rows="3" [ngModel]="p" (ngModelChange)="setParagraph(i, $event)" (focus)="focusOn($event, i)" data-testid="mt-paragraph"></textarea>
                  </mat-form-field>
                }
                <div class="moves">
                  <button mat-button type="button" [disabled]="first" (click)="move(i, -1)" [attr.aria-label]="'mailTemplates.up' | translate">↑</button>
                  <button mat-button type="button" [disabled]="last" (click)="move(i, 1)" [attr.aria-label]="'mailTemplates.down' | translate">↓</button>
                  @if (p !== button) {
                    <button mat-button type="button" (click)="remove(i)" [attr.aria-label]="'mailTemplates.remove' | translate" data-testid="mt-remove">×</button>
                  }
                </div>
              </div>
            }
          </div>
          <button mat-stroked-button type="button" (click)="add()" data-testid="mt-add">{{ 'mailTemplates.add' | translate }}</button>

          @if (current(); as c) {
            <div class="vars">
              <div class="label">{{ 'mailTemplates.variables' | translate }}</div>
              <p class="note">{{ 'mailTemplates.variablesHint' | translate }}</p>
              <div class="row-actions">
                @for (v of c.variables.allowed; track v) {
                  <button mat-stroked-button type="button" class="var" (mousedown)="$event.preventDefault()" (click)="insert(v)" [attr.data-testid]="'mt-var-' + v">
                    {{ token(v) }} · {{ 'mailTemplates.vars.' + v | translate }}@if (c.variables.required.includes(v)) { <span class="req">*</span> }
                  </button>
                }
              </div>
              <p class="note">{{ 'mailTemplates.requiredHint' | translate }}</p>
            </div>
          }

          @if (issues().length) {
            <div class="alert error" data-testid="mt-issues">
              <strong>{{ 'mailTemplates.issuesTitle' | translate }}</strong>
              <ul>
                @for (it of issues(); track $index) { <li>{{ issueText(it) }}</li> }
              </ul>
            </div>
          }

          <div class="row-actions actions">
            <button mat-flat-button type="button" [disabled]="!dirty() || issues().length > 0 || busy()" (click)="save()" data-testid="mt-save">{{ 'common.save' | translate }}</button>
            @if (dirty()) {
              <button mat-button type="button" (click)="discard()" data-testid="mt-discard">{{ 'mailTemplates.discard' | translate }}</button>
            }
            @if (current()?.customized && !draftIsOriginal()) {
              <button mat-button type="button" (click)="restore()" [disabled]="busy()" data-testid="mt-restore">{{ 'mailTemplates.restore' | translate }}</button>
            }
          </div>
          @if (dirty()) {
            <p class="note" data-testid="mt-unsaved">{{ (draftIsOriginal() ? 'mailTemplates.restoreLoaded' : 'mailTemplates.unsaved') | translate }}</p>
          }

          <div class="test">
            <mat-form-field appearance="outline">
              <mat-label>{{ 'mailTemplates.testTo' | translate }}</mat-label>
              <input matInput type="email" [(ngModel)]="testTo" data-testid="mt-test-to" />
            </mat-form-field>
            <button mat-stroked-button type="button" (click)="sendTest()" [disabled]="!validTestTo() || issues().length > 0 || sending()" data-testid="mt-test-send">{{ 'mailTemplates.testSend' | translate }}</button>
          </div>
          <p class="note">{{ 'mailTemplates.testHint' | translate }}</p>
          @if (test(); as t) {
            <div class="alert" [class.error]="!t.ok" data-testid="mt-test-result">
              @if (!t.ok) {
                <strong>{{ 'settings.mail.testFailed' | translate }}</strong> {{ t.error }}
              } @else if (t.skipped) {
                {{ 'settings.mail.testSkipped' | translate }}
              } @else {
                {{ 'settings.mail.testSent' | translate }}
              }
            </div>
          }

          <details class="history" data-testid="mt-history">
            <summary>{{ 'mailTemplates.history' | translate: { n: history().length } }}</summary>
            @if (history().length === 0) {
              <p class="muted">{{ 'mailTemplates.noHistory' | translate }}</p>
            }
            <ol>
              @for (r of history(); track r.version) {
                <li data-testid="mt-history-item">
                  <div>
                    <strong>v{{ r.version }}</strong> · {{ r.at | tzDate: tz }} · {{ r.by ?? '—' }}
                    @if (r.template) { · «{{ r.template.subject }}» } @else { · {{ 'mailTemplates.restoredOriginal' | translate }} }
                  </div>
                  @if (r.template) {
                    <button mat-button type="button" (click)="load(r.template)" data-testid="mt-history-load">{{ 'mailTemplates.loadVersion' | translate }}</button>
                  }
                </li>
              }
            </ol>
          </details>
        </section>

        <section class="card preview">
          <h3>{{ 'mailTemplates.preview' | translate }}</h3>
          <p class="note">{{ 'mailTemplates.previewHint' | translate }}</p>
          @if (preview(); as pv) {
            <p class="subject" data-testid="mt-preview-subject"><span class="muted">{{ 'mailTemplates.subject' | translate }}:</span> {{ pv.subject }}</p>
            <iframe sandbox="allow-same-origin" [srcdoc]="previewHtml()" [title]="'mailTemplates.preview' | translate" data-testid="mt-preview"></iframe>
          }
        </section>
      </div>
    }
  `,
  styles: [
    `
      .pickers { display: flex; gap: 16px; flex-wrap: wrap; margin-top: 8px; }
      .dot { margin-left: 4px; color: var(--efr-orange); font-weight: 700; }
      .segmented button.active .dot { color: #fff; }
      .status { margin: 16px 0 0; display: flex; gap: 10px; align-items: center; flex-wrap: wrap; font-size: 14px; color: var(--efr-gray-dark); }
      .layout { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 24px; align-items: start; margin-top: 24px; }
      @media (max-width: 1100px) { .layout { grid-template-columns: 1fr; } }
      .layout .card { margin: 0; }
      h3 { margin: 0 0 16px; }
      .full { width: 100%; }
      .hint { margin: -12px 0 20px; }
      .paragraphs { display: flex; flex-direction: column; gap: 4px; margin: 8px 0 12px; }
      .paragraph { display: flex; gap: 8px; align-items: flex-start; }
      .paragraph > mat-form-field, .paragraph > .button-box { flex: 1; }
      .button-box { background: var(--efr-surface-alt); padding: 12px 12px 0; margin-bottom: 20px; }
      .button-box .label, .vars .label { font-size: 13px; font-weight: 700; color: var(--efr-gray-dark); margin-bottom: 10px; }
      .moves { display: flex; flex-direction: column; padding-top: 4px; }
      .moves button { min-width: 36px; padding: 0 8px; }
      .vars { margin: 24px 0 8px; }
      .var { font-size: 13px; }
      .req { color: var(--efr-orange); margin-left: 2px; }
      .alert ul { margin: 8px 0 0; padding-left: 20px; }
      .actions { margin-top: 16px; }
      .test { display: flex; gap: 16px; align-items: flex-start; flex-wrap: wrap; margin-top: 24px; }
      .test mat-form-field { flex: 1 1 260px; }
      .test button { margin-top: 8px; }
      .history { margin-top: 24px; }
      .history summary { cursor: pointer; font-weight: 700; }
      .history ol { padding-left: 20px; }
      .history li { margin: 10px 0; font-size: 14px; }
      .preview .subject { font-size: 14px; margin: 0 0 12px; }
      iframe { width: 100%; height: 720px; border: 1px solid var(--efr-border); background: #fff; }
    `,
  ],
})
export class MailTemplatesPage implements OnInit, OnDestroy {
  private readonly api = inject(ApiService);
  private readonly i18n = inject(I18nService);
  private readonly notify = inject(NotifyService);
  private readonly sanitizer = inject(DomSanitizer);

  readonly keys = KEYS;
  readonly langs = LANGS;
  readonly button = BUTTON;
  readonly tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  readonly items = signal<MailTemplateDto[]>([]);
  readonly key = signal<string>('invitation');
  readonly lang = signal<string>('es');
  readonly draft = signal<MailTemplateTextDto | null>(null);
  readonly preview = signal<MailTemplatePreviewDto | null>(null);
  readonly issues = signal<MailTemplateIssueDto[]>([]);
  readonly history = signal<MailTemplateRevisionDto[]>([]);
  readonly busy = signal(false);
  readonly sending = signal(false);
  readonly test = signal<TestResult | null>(null);
  testTo = '';

  readonly current = computed(() => this.items().find((i) => i.key === this.key() && i.lang === this.lang()) ?? null);
  readonly dirty = computed(() => {
    const d = this.draft();
    const c = this.current();
    return !!d && !!c && JSON.stringify(clean(d)) !== JSON.stringify(clean(c.template));
  });
  /** The editor holds the platform's original text (after «restaurar», or edited back by hand). */
  readonly draftIsOriginal = computed(() => {
    const d = this.draft();
    const c = this.current();
    return !!d && !!c && JSON.stringify(clean(d)) === JSON.stringify(clean(c.original));
  });
  readonly previewHtml = computed<SafeHtml>(() => this.sanitizer.bypassSecurityTrustHtml(this.preview()?.html ?? ''));

  private focused: { el: HTMLInputElement | HTMLTextAreaElement; paragraph: number | null } | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;

  async ngOnInit(): Promise<void> {
    await this.reload();
    this.pick(this.key(), this.lang(), true);
  }

  ngOnDestroy(): void {
    clearTimeout(this.timer);
  }

  isCustomized(key: string, lang: string): boolean {
    return this.items().some((i) => i.key === key && i.lang === lang && i.customized);
  }

  token(variable: string): string {
    return `{{${variable}}}`;
  }

  validTestTo(): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.testTo.trim());
  }

  pick(key: string, lang: string, force = false): void {
    if (!force && this.dirty() && !confirm(this.i18n.t('mailTemplates.confirmDiscard'))) return;
    this.key.set(key);
    this.lang.set(lang);
    this.test.set(null);
    this.load(this.current()!.template);
    void this.loadHistory();
  }

  /** Puts a text in the editor (the one in use, or a version from the history). */
  load(t: MailTemplateTextDto): void {
    this.draft.set({ subject: t.subject, heading: t.heading ?? '', body: [...t.body], button: t.button ?? '' });
    this.focused = null;
    this.refreshPreview(0);
  }

  discard(): void {
    this.load(this.current()!.template);
  }

  set(field: 'subject' | 'heading' | 'button', value: string): void {
    this.update((d) => ({ ...d, [field]: value }));
  }

  setParagraph(i: number, value: string): void {
    this.update((d) => ({ ...d, body: d.body.map((p, j) => (j === i ? value : p)) }));
  }

  move(i: number, delta: number): void {
    this.update((d) => {
      const body = [...d.body];
      [body[i], body[i + delta]] = [body[i + delta], body[i]];
      return { ...d, body };
    });
  }

  remove(i: number): void {
    this.update((d) => ({ ...d, body: d.body.filter((_p, j) => j !== i) }));
  }

  add(): void {
    this.update((d) => ({ ...d, body: [...d.body, ''] }));
  }

  focusOn(event: FocusEvent, paragraph: number | null = null): void {
    this.focused = { el: event.target as HTMLInputElement | HTMLTextAreaElement, paragraph };
  }

  /** Inserts `{{variable}}` at the cursor of the subject or paragraph last focused (default: the first paragraph). */
  insert(variable: string): void {
    const d = this.draft();
    if (!d) return;
    const token = `{{${variable}}}`;
    const target = this.focused ?? { el: null, paragraph: d.body.findIndex((p) => p !== BUTTON) };
    const value = target.paragraph === null ? d.subject : (d.body[target.paragraph] ?? '');
    const start = target.el?.selectionStart ?? value.length;
    const end = target.el?.selectionEnd ?? value.length;
    const next = value.slice(0, start) + token + value.slice(end);
    if (target.paragraph === null) this.set('subject', next);
    else this.setParagraph(target.paragraph, next);
    const el = target.el;
    if (el) {
      setTimeout(() => {
        el.focus();
        el.setSelectionRange(start + token.length, start + token.length);
      });
    }
  }

  issueText(it: MailTemplateIssueDto): string {
    const field = it.field ? this.i18n.t('mailTemplates.fields.' + it.field) : '';
    return this.i18n.t('mailTemplates.issues.' + it.code, { ...it, field, variable: it.variable ? `{{${it.variable}}}` : '' });
  }

  /** Saving the original text goes back to it (no edited copy is kept in use); anything else saves a new version. */
  async save(): Promise<void> {
    if (this.current()?.customized && this.draftIsOriginal()) {
      await this.mutate(() => this.api.delete<{ item: MailTemplateDto }>(this.url()), 'mailTemplates.restored');
    } else {
      await this.mutate(() => this.api.put<{ item: MailTemplateDto }>(this.url(), { template: this.draft() }), 'common.saved');
    }
  }

  /** Only loads the original text in the editor, with its preview; nothing is saved until «Guardar» (QA 9.3). */
  restore(): void {
    this.load(this.current()!.original);
  }

  async sendTest(): Promise<void> {
    this.sending.set(true);
    this.test.set(null);
    try {
      this.test.set(await this.api.post<TestResult>(`${this.url()}/test`, { template: this.draft(), to: this.testTo.trim() }));
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.sending.set(false);
    }
  }

  private url(): string {
    return `/config/mail-templates/${this.key()}/${this.lang()}`;
  }

  private async mutate(call: () => Promise<{ item: MailTemplateDto }>, message: string): Promise<void> {
    this.busy.set(true);
    try {
      const { item } = await call();
      this.items.update((all) => all.map((i) => (i.key === item.key && i.lang === item.lang ? item : i)));
      this.load(item.template);
      void this.loadHistory();
      this.notify.ok(message);
    } catch (e) {
      const failure = toApiFailure(e);
      const details = failure.details as { issues?: MailTemplateIssueDto[] } | undefined;
      if (failure.code === 'INVALID_TEMPLATE' && details?.issues) this.issues.set(details.issues);
      else this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }

  private update(fn: (d: MailTemplateTextDto) => MailTemplateTextDto): void {
    const d = this.draft();
    if (!d) return;
    this.draft.set(fn(d));
    this.refreshPreview(350);
  }

  private refreshPreview(delay: number): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(async () => {
      const d = this.draft();
      if (!d) return;
      try {
        const pv = await this.api.post<MailTemplatePreviewDto>(`${this.url()}/preview`, { template: d });
        this.preview.set(pv);
        this.issues.set(pv.issues);
      } catch (e) {
        this.notify.error(e);
      }
    }, delay);
  }

  private async reload(): Promise<void> {
    this.items.set((await this.api.get<{ items: MailTemplateDto[] }>('/config/mail-templates')).items);
  }

  private async loadHistory(): Promise<void> {
    const key = this.key();
    const lang = this.lang();
    const { items } = await this.api.get<{ items: MailTemplateRevisionDto[] }>(`/config/mail-templates/${key}/${lang}/history`);
    if (key === this.key() && lang === this.lang()) this.history.set(items);
  }
}

/** Comparable form: trimmed fields, blank heading dropped, `{{ x }}` → `{{x}}` (as the API saves it). */
function clean(t: MailTemplateTextDto): MailTemplateTextDto {
  const c = (s: string) => s.trim().replace(/\{\{\s*(\w+)\s*\}\}/g, '{{$1}}');
  const heading = c(t.heading ?? '');
  return { subject: c(t.subject), ...(heading ? { heading } : {}), body: t.body.map(c), button: c(t.button ?? '') };
}
