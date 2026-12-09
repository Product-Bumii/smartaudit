import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiService } from '../../core/api.service';
import { NotifyService } from '../../core/notify.service';

interface Settings {
  mailFromName: string;
  mailFromAddress: string;
  norms: string[];
  maximumOverMinimumPercent: number;
}

/** Mail transport of this server (from its environment; never the password). */
interface MailStatus {
  provider: 'smtp' | 'memory' | 'disabled';
  host: string | null;
  user: string | null;
  hasPassword: boolean;
}

interface MailTestResult {
  ok: boolean;
  provider: string;
  skipped?: boolean;
  error?: string;
}

/**
 * General settings. Technical settings (AI confidence threshold, AI provider, data retention) are not
 * exposed in the interface (decision 55); they keep their defaults in the `settings` collection.
 * The mail card shows the SMTP transport of the server and sends a test message.
 */
@Component({
  selector: 'app-settings',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatInputModule, TranslatePipe],
  template: `
    <form [formGroup]="form" (ngSubmit)="save()">
      <section class="card">
        <h2>{{ 'settings.general' | translate }}</h2>
        <div class="grid-2">
          <mat-form-field appearance="outline"><mat-label>{{ 'settings.mailFromName' | translate }}</mat-label><input matInput formControlName="mailFromName" /></mat-form-field>
          <mat-form-field appearance="outline"><mat-label>{{ 'settings.mailFromAddress' | translate }}</mat-label><input matInput type="email" formControlName="mailFromAddress" /></mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>{{ 'settings.norms' | translate }}</mat-label>
            <input matInput formControlName="norms" />
            <mat-hint>{{ 'settings.normsHint' | translate }}</mat-hint>
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>{{ 'settings.maximumOverMinimum' | translate }}</mat-label>
            <input matInput type="number" min="0" max="500" formControlName="maximumOverMinimumPercent" data-testid="settings-max-over-min" />
            <span matTextSuffix>%</span>
            <mat-hint>{{ 'settings.maximumOverMinimumHint' | translate }}</mat-hint>
          </mat-form-field>
        </div>
      </section>
      <button mat-flat-button type="submit" [disabled]="form.invalid">{{ 'common.save' | translate }}</button>
    </form>

    <section class="card mail" data-testid="mail-card">
      <h2>{{ 'settings.mail.title' | translate }}</h2>
      @if (mail(); as m) {
        <p data-testid="mail-status">
          @if (m.provider === 'smtp') {
            {{ 'settings.mail.smtp' | translate: { host: m.host, user: m.user ?? '—' } }}
            @if (m.user && !m.hasPassword) { <strong>{{ 'settings.mail.noPassword' | translate }}</strong> }
          } @else if (m.provider === 'disabled') {
            {{ 'settings.mail.disabled' | translate }}
          } @else {
            {{ 'settings.mail.memory' | translate }}
          }
        </p>
      }
      <p class="muted">{{ 'settings.mail.senderNote' | translate }}</p>
      <div class="test">
        <mat-form-field appearance="outline">
          <mat-label>{{ 'settings.mail.testTo' | translate }}</mat-label>
          <input matInput type="email" [formControl]="testTo" data-testid="mail-test-to" />
        </mat-form-field>
        <button mat-stroked-button type="button" (click)="sendTest()" [disabled]="testTo.invalid || sending()" data-testid="mail-test-send">{{ 'settings.mail.testSend' | translate }}</button>
      </div>
      @if (test(); as t) {
        <div class="alert" [class.error]="!t.ok" data-testid="mail-test-result">
          @if (!t.ok) {
            <strong>{{ 'settings.mail.testFailed' | translate }}</strong> {{ t.error }}
          } @else if (t.skipped) {
            {{ 'settings.mail.testSkipped' | translate }}
          } @else {
            {{ 'settings.mail.testSent' | translate }}
          }
        </div>
      }
    </section>
  `,
  styles: [
    `
      .mail { margin-top: 32px; }
      .test { display: flex; gap: 16px; align-items: flex-start; flex-wrap: wrap; }
      .test mat-form-field { flex: 1 1 320px; max-width: 420px; }
      .test button { margin-top: 8px; }
    `,
  ],
})
export class SettingsPage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly notify = inject(NotifyService);
  readonly form = inject(FormBuilder).nonNullable.group({
    mailFromName: ['', Validators.required],
    mailFromAddress: ['', [Validators.required, Validators.email]],
    norms: ['', Validators.required],
    maximumOverMinimumPercent: [50, [Validators.required, Validators.min(0), Validators.max(500)]],
  });

  readonly mail = signal<MailStatus | null>(null);
  readonly test = signal<MailTestResult | null>(null);
  readonly sending = signal(false);
  readonly testTo = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] });

  async ngOnInit(): Promise<void> {
    this.api.get<{ item: MailStatus }>('/config/settings/mail').then((r) => this.mail.set(r.item), () => undefined);
    const { item } = await this.api.get<{ item: Settings }>('/config/settings');
    this.form.reset({ mailFromName: item.mailFromName, mailFromAddress: item.mailFromAddress, norms: item.norms.join(', '), maximumOverMinimumPercent: item.maximumOverMinimumPercent ?? 50 });
  }

  async save(): Promise<void> {
    const v = this.form.getRawValue();
    try {
      await this.api.put('/config/settings', {
        mailFromName: v.mailFromName,
        mailFromAddress: v.mailFromAddress,
        norms: v.norms.split(',').map((s) => s.trim()).filter(Boolean),
        maximumOverMinimumPercent: Number(v.maximumOverMinimumPercent),
      });
      this.notify.ok('common.saved');
    } catch (e) {
      this.notify.error(e);
    }
  }

  async sendTest(): Promise<void> {
    this.sending.set(true);
    this.test.set(null);
    try {
      this.test.set(await this.api.post<MailTestResult>('/config/settings/mail/test', { to: this.testTo.value.trim() }));
    } catch (e) {
      this.notify.error(e);
    } finally {
      this.sending.set(false);
    }
  }
}
