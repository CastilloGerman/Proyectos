import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CookieConsentService } from '../../core/consent/cookie-consent.service';

@Component({
  selector: 'app-cookie-banner',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (consent.status() === null) {
      <div class="cookie-banner" role="dialog" aria-label="Consentimiento de cookies">
        <p>
          Usamos cookies necesarias para el funcionamiento del servicio y,
          con tu consentimiento, analítica de uso de Vercel para mejorar Noemi.
          Esa analítica no usa cookies ni guarda información de seguimiento en el dispositivo.
          <a routerLink="/cookies">Política de cookies</a>
        </p>
        <button type="button" class="btn-reject" (click)="consent.reject()">Rechazar</button>
        <button type="button" class="btn-accept" (click)="consent.accept()">Aceptar</button>
      </div>
    }
  `,
})
export class CookieBannerComponent {
  readonly consent = inject(CookieConsentService);
}
