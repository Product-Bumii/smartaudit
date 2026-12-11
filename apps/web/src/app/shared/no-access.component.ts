import { Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

/**
 * Audit that does not exist or is not the user's (QA 8.2). The API answers «not found» for both, on purpose, so the
 * page says the same and shows no data of the audit.
 */
@Component({
  selector: 'app-no-access',
  imports: [RouterLink, MatButtonModule, TranslatePipe],
  template: `
    <section class="card" role="alert" data-testid="no-access">
      <h1>{{ 'noAccess.title' | translate }}</h1>
      <p class="lead">{{ 'noAccess.text' | translate }}</p>
      <a mat-flat-button routerLink="/campaigns">{{ 'noAccess.back' | translate }}</a>
    </section>
  `,
  styles: `.lead { margin: 0 0 20px; max-width: 640px; }`,
})
export class NoAccessComponent {}
