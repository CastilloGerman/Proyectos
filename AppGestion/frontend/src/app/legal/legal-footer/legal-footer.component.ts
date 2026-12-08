import { Component, computed, inject, ChangeDetectionStrategy } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { TranslatePipe } from '@ngx-translate/core';
import { AuthService } from '../../core/auth/auth.service';
import { isLegalPath } from '../legal-paths';

@Component({
  selector: 'app-legal-footer',
  standalone: true,
  imports: [RouterLink, MatButtonModule, MatIconModule, TranslatePipe],
  template: `
    <footer class="legal-footer">
      @if (showBackToHome()) {
        <div class="legal-back-home">
          <a mat-stroked-button [routerLink]="backToHomeLink()" class="legal-back-home-btn">
            <mat-icon>arrow_back</mat-icon>
            {{ 'legalNav.backHome' | translate }}
          </a>
        </div>
      }
      <nav class="footer-legal" [attr.aria-label]="'legalNav.aria' | translate">
        <a routerLink="/aviso-legal">{{ 'legalNav.notice' | translate }}</a>
        <a routerLink="/privacidad">{{ 'legalNav.privacy' | translate }}</a>
        <a routerLink="/terminos">{{ 'legalNav.terms' | translate }}</a>
        <a routerLink="/cookies">{{ 'legalNav.cookies' | translate }}</a>
        <a routerLink="/reembolsos">{{ 'legalNav.refunds' | translate }}</a>
        <a routerLink="/cuenta/contactar-soporte">{{ 'legalNav.contact' | translate }}</a>
      </nav>
    </footer>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [
    `
      .legal-footer {
        max-width: 800px;
        margin: 0 auto;
      }

      .legal-back-home {
        display: flex;
        justify-content: center;
        padding: 32px 24px 8px;
      }

      .legal-back-home-btn mat-icon {
        margin-right: 4px;
      }
    `,
  ],
})
export class LegalFooterComponent {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);

  readonly showBackToHome = computed(() => isLegalPath(this.router.url));
  readonly backToHomeLink = computed(() => (this.auth.isAuthenticated() ? '/dashboard' : '/'));
}
