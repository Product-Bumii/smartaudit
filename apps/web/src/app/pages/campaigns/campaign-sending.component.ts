import { Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { DomSanitizer, type SafeHtml } from '@angular/platform-browser';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiService } from '../../core/api.service';
import { I18nService } from '../../core/i18n.service';
import type { CampaignDto, SendingStateDto } from '../../core/models';
import { NotifyService } from '../../core/notify.service';
import { TzDatePipe } from '../../shared/tz-date.pipe';

/**
 * Sends of the audit under the auditor's control (decision 107), at the end of its configuration: who receives the
 * invitation, when and with which text. Nothing is sent until the auditor presses «Guardar» (after loading or
 * replacing the sample, after editing the audit and for people added while it is open). While the audit is open,
 * the auditor can resend the invitation to the people who have not completed.
 */
@Component({
  selector: 'app-campaign-sending',
  imports: [MatButtonModule, TranslatePipe, TzDatePipe],
  template: `
    @if (sending(); as s) {
      <section class="card sending" id="sending" data-testid="sending-section">
        <h2 class="section-title">{{ 'sending.title' | translate }}</h2>

        @if (s.state === 'pending') {
          <div class="alert warn" role="status" data-testid="sending-pending">{{ (campaign().status === 'en_curso' ? 'sending.pendingIntroAppend' : 'sending.pendingIntro') | translate }}</div>
        } @else if (s.state === 'confirmed') {
          <p class="saved" data-testid="sending-confirmed">
            <span class="chip solid">{{ 'sending.saved' | translate }}</span>
            {{ 'sending.savedBy' | translate: { by: s.confirmedBy ?? '—' } }} · {{ s.confirmedAt | tzDate: tz(s) }}
          </p>
        }

        @if (s.state === 'pending' || (s.state === 'confirmed' && campaign().status === 'muestra_cargada')) {
          <h3>{{ (s.state === 'pending' ? 'sending.willSend' : 'sending.scheduled') | translate }}</h3>
          <ul class="facts" data-testid="sending-facts">
            <li>
              <strong>{{ (s.release.withEmail === 1 ? 'sending.invitationsOne' : 'sending.invitations') | translate: { n: s.release.withEmail } }}</strong>
              @if (s.release.immediate) {
                {{ 'sending.whenNow' | translate }}
              } @else {
                {{ 'sending.whenDate' | translate: { date: (s.release.sendAt | tzDate: tz(s)) } }}
              }
            </li>
            @if (s.release.noEmail) {
              <li>{{ (s.release.noEmail === 1 ? 'sending.codesOne' : 'sending.codes') | translate: { n: s.release.noEmail } }}</li>
            }
            @if (campaign().status === 'muestra_cargada' && s.reminders.length) {
              <li>{{ 'sending.reminders' | translate: { dates: reminderDates(s) } }}</li>
            }
            @if (s.closesAt) {
              <li>{{ 'sending.closes' | translate: { date: (s.closesAt | tzDate: tz(s)) } }}</li>
            }
            <li>{{ 'sending.language' | translate: { lang: ('lang.' + s.language | translate) } }}</li>
          </ul>
        }

        @if (s.invitation; as inv) {
          <details class="preview" [open]="s.state === 'pending'" data-testid="sending-preview">
            <summary>{{ 'sending.preview' | translate }}</summary>
            <p class="subject"><span class="muted">{{ 'sending.subject' | translate }}:</span> {{ inv.subject }}</p>
            <iframe sandbox="allow-same-origin" [srcdoc]="previewHtml()" [title]="'sending.preview' | translate"></iframe>
            <p class="note">{{ 'sending.previewHint' | translate }}</p>
          </details>
        }

        @if (s.state === 'pending') {
          <div class="save-bar">
            <button mat-flat-button type="button" (click)="save(s)" [disabled]="busy()" data-testid="sending-save">{{ 'sending.save' | translate }}</button>
            <span class="note">{{ 'sending.saveHint' | translate }}</span>
          </div>
        }

        @if (campaign().status === 'en_curso') {
          <div class="resend" data-testid="resend-block">
            <h3>{{ 'sending.resendTitle' | translate }}</h3>
            <p class="muted">{{ (s.resend.recipients === 1 ? 'sending.resendHintOne' : 'sending.resendHint') | translate: { n: s.resend.recipients } }}</p>
            <button mat-stroked-button type="button" (click)="resend(s)" [disabled]="!s.resend.allowed || busy()" data-testid="resend-invitations">{{ 'sending.resend' | translate }}</button>
            @if (s.resend.history.length) {
              <ol class="history" data-testid="resend-history">
                @for (r of s.resend.history; track r.n) {
                  <li>{{ 'sending.resendItem' | translate: { n: r.n, by: r.by ?? '—', sent: r.sent, total: r.recipients } }} · {{ r.at | tzDate: tz(s) }}</li>
                }
              </ol>
            }
          </div>
        }
      </section>
    }
  `,
  styles: `
    .saved { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; margin: 0 0 8px; font-size: 15px; }
    h3 { margin: 24px 0 12px; }
    .facts { margin: 0; padding-left: 20px; font-size: 15px; line-height: 1.7; }
    .preview { margin-top: 20px; }
    .preview summary { cursor: pointer; font-weight: 700; }
    .preview .subject { font-size: 14px; margin: 12px 0; }
    iframe { width: 100%; max-width: 640px; height: 560px; border: 1px solid var(--efr-border); background: #fff; display: block; }
    .save-bar { display: flex; gap: 16px; align-items: center; flex-wrap: wrap; margin-top: 28px; padding-top: 20px; border-top: 1px solid var(--efr-border); }
    .resend { margin-top: 24px; padding-top: 8px; border-top: 1px solid var(--efr-border); }
    .history { margin: 16px 0 0; padding-left: 20px; font-size: 14px; color: var(--efr-gray-dark); }
  `,
})
export class CampaignSendingComponent {
  readonly campaign = input.required<CampaignDto>();
  /** Every time the state is (re)loaded or changed, so the page can show the notice at the top. */
  readonly stateChange = output<SendingStateDto>();
  private readonly api = inject(ApiService);
  private readonly i18n = inject(I18nService);
  private readonly notify = inject(NotifyService);
  private readonly sanitizer = inject(DomSanitizer);

  readonly sending = signal<SendingStateDto | null>(null);
  readonly busy = signal(false);
  readonly previewHtml = computed<SafeHtml>(() => this.sanitizer.bypassSecurityTrustHtml(this.sending()?.invitation?.html ?? ''));

  constructor() {
    // Reload whenever the audit changes (sample loaded, edited, status).
    effect(() => {
      const c = this.campaign();
      void this.load(c.id);
    });
  }

  tz(s: SendingStateDto): string {
    return s.timeZone ?? 'UTC';
  }

  reminderDates(s: SendingStateDto): string {
    const fmt = new Intl.DateTimeFormat(this.i18n.lang(), { day: 'numeric', month: 'long', timeZone: this.tz(s) });
    return s.reminders.map((r) => fmt.format(new Date(r.sendAt))).join(', ');
  }

  async save(s: SendingStateDto): Promise<void> {
    const when = s.release.immediate ? this.i18n.t('sending.whenNow') : this.i18n.t('sending.whenDate', { date: new Intl.DateTimeFormat(this.i18n.lang(), { dateStyle: 'long', timeStyle: 'short', timeZone: this.tz(s) }).format(new Date(s.release.sendAt!)) });
    if (!confirm(this.i18n.t('sending.confirm', { n: s.release.withEmail, when }))) return;
    await this.call(`/campaigns/${this.campaign().id}/sending/confirm`, 'sending.savedOk');
  }

  async resend(s: SendingStateDto): Promise<void> {
    if (!confirm(this.i18n.t('sending.resendConfirm', { n: s.resend.recipients }))) return;
    await this.call(`/campaigns/${this.campaign().id}/invitations/resend`, 'sending.resendOk');
  }

  private async call(url: string, message: string): Promise<void> {
    this.busy.set(true);
    try {
      const s = await this.api.post<SendingStateDto>(url);
      this.sending.set(s);
      this.stateChange.emit(s);
      this.notify.ok(message);
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.busy.set(false);
    }
  }

  private async load(id: string): Promise<void> {
    try {
      const s = await this.api.get<SendingStateDto>(`/campaigns/${id}/sending`);
      this.sending.set(s);
      this.stateChange.emit(s);
    } catch (e) {
      this.notify.error(e);
    }
  }
}
