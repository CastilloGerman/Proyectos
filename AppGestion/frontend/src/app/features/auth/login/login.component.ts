import { AfterViewInit, Component, OnInit, ViewChild, ElementRef, signal, computed, inject, DestroyRef, ChangeDetectionStrategy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators, FormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Subscription } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LegalFooterComponent } from '../../../legal/legal-footer/legal-footer.component';
import { AnimatedBackgroundComponent } from '../../../shared/animated-background/animated-background.component';

/** Client ID de Google para el botón "Iniciar con Google" (mismo que en environment). */
const DEFAULT_GOOGLE_CLIENT_ID = '622654316729-itkgprp568mrobd3v8lgnah0cfjchog9.apps.googleusercontent.com';

interface GoogleIdApi {
  initialize: (config: Record<string, unknown>) => void;
  renderButton: (el: HTMLElement, options: Record<string, unknown>) => void;
}

/**
 * Un solo initialize() para toda la app. El callback vive aquí y delega en el
 * LoginComponent que esté en pantalla: si se reinicializa en cada visita, Google
 * avisa y a veces se queda con el callback de una pantalla ya destruida.
 */
let gisCredentialHandler: ((credential: string) => void) | null = null;
let gisInitializedClientId: string | null = null;

function googleIdApi(): GoogleIdApi | null {
  const win = window as Window & { google?: { accounts?: { id?: GoogleIdApi } } };
  return win.google?.accounts?.id ?? null;
}

function onGisCredential(response: { credential?: string }): void {
  const credential = response?.credential?.trim();
  if (credential) {
    gisCredentialHandler?.(credential);
  }
}

@Component({
    selector: 'app-login',
    imports: [
        ReactiveFormsModule,
        FormsModule,
        RouterLink,
        MatFormFieldModule,
        MatInputModule,
        MatButtonModule,
        MatProgressSpinnerModule,
        MatSnackBarModule,
        TranslatePipe,
        LegalFooterComponent,
        AnimatedBackgroundComponent,
    ],
    template: `
    <div class="login-page" id="login-page-top">
    <div class="login-wrapper">
        <app-animated-background [opacity]="0.34" />
        <div class="login-container">
        <div class="login-card">
          <div class="login-logo">
            <img src="assets/noemi-logo.png" alt="Noemí" class="login-logo-img" />
          </div>
          @if (referralToken()) {
          <p class="referral-banner">{{ 'auth.login.referralBanner' | translate }}</p>
          }
          <h1 class="login-title">{{ 'auth.login.title' | translate }}</h1>
          <form [formGroup]="form" (ngSubmit)="onSubmit()" class="login-form">
            <mat-form-field appearance="outline" floatLabel="always" class="full-width">
              <mat-label>{{ 'auth.login.email' | translate }}</mat-label>
              <input matInput formControlName="email" type="email" autocomplete="email">
              <mat-hint class="login-email-hint">{{ 'auth.login.emailHint' | translate }}</mat-hint>
              @if (form.get('email')?.hasError('required') && form.get('email')?.touched) {
                <mat-error>{{ 'auth.login.emailRequired' | translate }}</mat-error>
              }
              @if (form.get('email')?.hasError('email')) {
                <mat-error>{{ 'auth.login.emailInvalid' | translate }}</mat-error>
              }
            </mat-form-field>
            <mat-form-field appearance="outline" floatLabel="always" class="full-width">
              <mat-label>{{ 'auth.login.password' | translate }}</mat-label>
              <input matInput formControlName="password" type="password" autocomplete="current-password">
              @if (form.get('password')?.hasError('required') && form.get('password')?.touched) {
                <mat-error>{{ 'auth.login.passwordRequired' | translate }}</mat-error>
              }
            </mat-form-field>
            @if (totpStep()) {
              <mat-form-field appearance="outline" floatLabel="always" class="full-width">
                <mat-label>{{ 'auth.login.totpLabel' | translate }}</mat-label>
                <input
                  matInput
                  formControlName="totpCode"
                  inputmode="numeric"
                  maxlength="6"
                  autocomplete="one-time-code"
                />
                <mat-hint>{{ 'auth.login.sixDigitsHint' | translate }}</mat-hint>
                @if (form.get('totpCode')?.hasError('required') && form.get('totpCode')?.touched) {
                  <mat-error>{{ 'auth.login.totpRequired' | translate }}</mat-error>
                }
                @if (form.get('totpCode')?.hasError('pattern') && form.get('totpCode')?.touched) {
                  <mat-error>{{ 'auth.login.totpPattern' | translate }}</mat-error>
                }
              </mat-form-field>
              <p class="login-totp-hint">{{ 'auth.login.totpHint' | translate }}</p>
            }
            <button mat-raised-button color="primary" type="submit" [disabled]="loading || googleLoading()" class="submit-btn">
              @if (loading) {
                <mat-spinner diameter="24"></mat-spinner>
              } @else {
                {{ 'auth.login.submit' | translate }}
              }
            </button>
          </form>
          @if (emailNotVerified()) {
            <div class="google-totp-box">
              <p class="login-totp-hint">{{ 'auth.login.emailNotVerified' | translate }}</p>
              <button
                mat-stroked-button
                type="button"
                class="google-totp-submit"
                [disabled]="resendingVerification"
                (click)="resendVerification()"
              >
                {{ 'auth.login.resendVerification' | translate }}
              </button>
            </div>
          }
          <div class="login-divider">
            <span>{{ 'auth.login.dividerOr' | translate }}</span>
          </div>
          <div class="google-button-wrap" [class.google-button-busy]="googleLoading()">
            <div #googleButtonRef class="google-button-inner"></div>
            @if (googleLoading()) {
              <div class="google-button-overlay"></div>
              <p class="google-wait" role="status">
                <mat-spinner diameter="18"></mat-spinner>
                {{ 'auth.login.googleSigningIn' | translate }}
              </p>
            }
            @if (!googleClientId) {
              <button type="button" class="google-fallback-btn" (click)="onGoogleFallback()">
                <span class="google-g-letter">G</span>
                {{ 'auth.login.googleContinue' | translate }}
              </button>
            }
          </div>
          @if (googleTotpStep()) {
            <div class="google-totp-box">
              <p class="login-totp-hint">{{ 'auth.login.googleTotpIntro' | translate }}</p>
              <mat-form-field appearance="outline" floatLabel="always" class="full-width">
                <mat-label>{{ 'auth.login.googleTotpLabel' | translate }}</mat-label>
                <input
                  matInput
                  [(ngModel)]="googleTotpCode"
                  [ngModelOptions]="{ standalone: true }"
                  inputmode="numeric"
                  maxlength="6"
                  autocomplete="one-time-code"
                />
                <mat-hint>{{ 'auth.login.sixDigitsHint' | translate }}</mat-hint>
              </mat-form-field>
              <button
                mat-stroked-button
                type="button"
                class="google-totp-submit"
                [disabled]="loading || !isSixDigits(googleTotpCode)"
                (click)="submitGoogleTotp()"
              >
                {{ 'auth.login.googleTotpSubmit' | translate }}
              </button>
            </div>
          }
          <a routerLink="/forgot-password" class="forgot-link">{{ 'auth.login.forgotPassword' | translate }}</a>
          <a [routerLink]="['/register']" [queryParams]="registerLinkQueryParams()" class="register-link">{{ 'auth.login.register' | translate }}</a>
        </div>
      </div>
    </div>
    <app-legal-footer />
    </div>
  `,
    changeDetection: ChangeDetectionStrategy.Eager,
    styles: [`
    .login-page {
      display: flex;
      flex-direction: column;
      min-height: 100vh;
    }

    .login-wrapper {
      flex: 1;
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: stretch;
      justify-content: center;
      padding: 24px;
      background: var(--app-bg-page, #f6f4f1);
      overflow: hidden;
      transition: background 0.4s ease;
    }

    .login-layout {
      position: relative;
      z-index: 1;
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(280px, 420px);
      gap: clamp(2rem, 5vw, 4rem);
      align-items: center;
      width: 100%;
      max-width: 1100px;
      margin: 0 auto;
    }

    .hero-section {
      position: relative;
    }

    .hero-content {
      position: relative;
      z-index: 1;
      max-width: 36rem;
    }

    .hero-headline {
      margin: 0 0 1.25rem;
      font-size: clamp(1.85rem, 4.5vw, 3rem);
      font-weight: 800;
      letter-spacing: 0.02em;
      line-height: 1.12;
      text-transform: uppercase;
      color: #2d3e50;
    }

    .hero-accent-line {
      height: 4px;
      max-width: 120px;
      margin-bottom: 1.25rem;
      border-radius: 999px;
      background: linear-gradient(90deg, #6b3fa0 0%, #f5843a 50%, #f05a5a 100%);
    }

    .hero-lead {
      margin: 0;
      font-size: clamp(1rem, 2vw, 1.15rem);
      line-height: 1.6;
      color: #64748b;
      max-width: 32rem;
    }

    @media (max-width: 900px) {
      .login-wrapper {
        align-items: center;
        padding-inline: 16px;
      }

      .login-layout {
        grid-template-columns: minmax(0, 1fr);
        width: 100%;
        max-width: min(420px, 100%);
        margin-inline: auto;
        justify-items: center;
      }

      .hero-section,
      .login-container {
        width: 100%;
        max-width: 100%;
        min-width: 0;
        justify-self: stretch;
      }

      .hero-section {
        text-align: center;
      }

      .hero-content {
        max-width: none;
        margin: 0 auto;
      }

      .hero-accent-line {
        margin-left: auto;
        margin-right: auto;
      }

      .hero-lead {
        max-width: none;
      }

      .login-container {
        display: flex;
        justify-content: center;
      }

      .login-card {
        width: 100%;
        max-width: 100%;
        box-sizing: border-box;
        padding: 32px 20px;
      }

      .google-button-wrap,
      .google-button-inner {
        width: 100%;
        max-width: 100%;
      }

      .google-button-inner ::ng-deep iframe {
        max-width: 100%;
      }

      .google-fallback-btn {
        max-width: 100%;
      }
    }

    .login-about-anchor {
      flex-shrink: 0;
    }

    @keyframes scrollHint {
      0%, 100% { transform: translateX(-50%) translateY(0); }
      50% { transform: translateX(-50%) translateY(5px); }
    }

    .scroll-down-btn {
      position: absolute;
      bottom: 28px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 2;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      padding: 8px 16px;
      border: none;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.85);
      color: #1e3a8a;
      font-family: inherit;
      font-size: 0.8rem;
      font-weight: 600;
      cursor: pointer;
      box-shadow: 0 4px 16px rgba(30, 58, 138, 0.12);
      animation: scrollHint 2.5s ease-in-out infinite;
      transition: background 0.2s ease, color 0.2s ease;
    }

    .scroll-down-btn:hover {
      background: #fff;
      color: #172554;
      animation-play-state: paused;
      transform: translateX(-50%);
    }

    .scroll-down-btn-label {
      letter-spacing: 0.02em;
    }

    .scroll-down-btn-icon {
      display: block;
      opacity: 0.9;
    }

    .login-container {
      position: relative;
      z-index: 1;
      width: 100%;
      max-width: 420px;
      min-width: 0;
      margin: 0 auto;
    }

    .login-card {
      position: relative;
      z-index: 1;
      background: rgba(255, 255, 255, 0.95);
      border-radius: 28px;
      padding: 40px 36px;
      box-shadow: 0 20px 60px rgba(30, 58, 138, 0.08), 0 8px 24px rgba(0, 0, 0, 0.04);
      transition: box-shadow 0.3s ease, transform 0.3s ease;
    }

    .login-card:hover {
      box-shadow: 0 24px 72px rgba(30, 58, 138, 0.1), 0 12px 32px rgba(0, 0, 0, 0.06);
    }

    .login-logo {
      text-align: center;
      margin-bottom: 24px;
    }

    .login-logo-img {
      height: 96px;
      width: auto;
      object-fit: contain;
    }

    .login-title {
      margin: 20px 0 20px 0;
      font-size: 1.6rem;
      font-weight: 600;
      color: #1e293b;
      text-align: center;
      letter-spacing: -0.02em;
    }

    .login-tagline {
      margin: 0 0 4px 0;
      font-size: 1rem;
      font-weight: 600;
      color: #1e3a8a;
      text-align: center;
    }

    .login-subtitle {
      margin: 0 0 12px 0;
      font-size: 0.95rem;
      color: #64748b;
      text-align: center;
    }

    .referral-banner {
      margin: 0 0 18px;
      padding: 10px 12px;
      font-size: 0.82rem;
      line-height: 1.4;
      text-align: center;
      color: #1e3a8a;
      background: rgba(30, 58, 138, 0.08);
      border-radius: 12px;
    }

    .login-divider {
      display: flex;
      align-items: center;
      gap: 12px;
      margin: 20px 0 16px 0;
    }

    .login-divider::before,
    .login-divider::after {
      content: '';
      flex: 1;
      height: 1px;
      background: var(--app-border, rgba(0,0,0,0.08));
    }

    .login-divider span {
      font-size: 0.8rem;
      color: #94a3b8;
    }

    .google-button-wrap {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      margin-bottom: 8px;
      min-height: 44px;
      width: 100%;
      max-width: 100%;
      overflow: hidden;
    }

    .google-button-overlay {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 44px;
      z-index: 2;
    }

    .google-wait {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      margin: 8px 0 0;
      font-size: 0.9rem;
      font-weight: 500;
      color: #1e3a8a;
    }

    .google-wait mat-spinner {
      margin-right: 0;
    }

    .google-button-inner {
      min-height: 44px;
      width: 100%;
      max-width: 320px;
      display: flex;
      justify-content: center;
      align-items: center;
    }

    .google-button-inner ::ng-deep iframe {
      margin: 0;
    }

    .google-fallback-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 12px;
      width: 100%;
      max-width: 320px;
      padding: 10px 20px;
      font-size: 1rem;
      font-weight: 500;
      color: #3c4043;
      background: #fff;
      border: 1px solid #dadce0;
      border-radius: 8px;
      cursor: pointer;
      transition: background 0.2s, box-shadow 0.2s;
    }

    .google-fallback-btn:hover {
      background: #f8f9fa;
      box-shadow: 0 1px 3px rgba(0,0,0,0.08);
    }

    .google-g-letter {
      width: 20px;
      height: 20px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 1.1rem;
      font-weight: 600;
      color: #4285f4;
      font-family: inherit;
    }

    .login-form {
      display: block;
    }

    .full-width {
      width: 100%;
      display: block;
      margin-bottom: 8px;
    }

    .full-width ::ng-deep .mat-mdc-form-field-subscript-wrapper {
      margin-bottom: 8px;
    }

    .full-width ::ng-deep .mat-mdc-text-field-wrapper {
      border-radius: 14px;
    }

    .login-card .mat-mdc-form-field {
      --mdc-outlined-text-field-input-text-color: #0f172a;
      --mdc-outlined-text-field-label-text-color: #1e293b;
      --mdc-outlined-text-field-hover-label-text-color: #0f172a;
      --mdc-outlined-text-field-focus-label-text-color: #1e3a8a;
      --mdc-outlined-text-field-outline-color: #475569;
      --mdc-outlined-text-field-hover-outline-color: #1e3a8a;
      --mdc-outlined-text-field-focus-outline-color: #1e3a8a;
      --mat-form-field-outlined-label-text-color: #1e293b;
      --mat-form-field-outlined-label-text-populated-color: #1e293b;
      --mat-form-field-hint-text-color: #334155;
    }

    .full-width ::ng-deep .mdc-floating-label {
      width: auto;
      max-width: none;
      overflow: visible;
      white-space: nowrap;
    }

    .login-card ::ng-deep .mdc-notched-outline__leading,
    .login-card ::ng-deep .mdc-notched-outline__trailing {
      border-color: #475569 !important;
    }

    .login-card ::ng-deep .mat-mdc-form-field:focus-within .mdc-notched-outline__leading,
    .login-card ::ng-deep .mat-mdc-form-field:focus-within .mdc-notched-outline__trailing {
      border-color: #1e3a8a !important;
      border-width: 2px !important;
    }

    .login-email-hint {
      font-size: 0.8rem;
    }

    .full-width ::ng-deep .mdc-notched-outline__leading,
    .full-width ::ng-deep .mdc-notched-outline__notch,
    .full-width ::ng-deep .mdc-notched-outline__trailing {
      transition: border-color 0.25s ease, box-shadow 0.25s ease;
    }

    .submit-btn {
      width: 100%;
      margin-top: 16px;
      margin-bottom: 8px;
      padding: 12px 24px;
      font-size: 1rem;
      border-radius: 14px;
      transition: all 0.3s ease;
    }

    .submit-btn:hover:not(:disabled) {
      transform: translateY(-1px);
      box-shadow: 0 8px 24px rgba(30, 58, 138, 0.25);
    }

    .forgot-link {
      display: block;
      text-align: center;
      padding-top: 12px;
      color: #334155;
      text-decoration: none;
      font-size: 0.875rem;
      transition: color 0.25s ease;
    }

    .forgot-link:hover {
      color: #1e3a8a;
    }

    .register-link {
      display: block;
      text-align: center;
      padding: 16px 0 0;
      color: #1e3a8a;
      font-weight: 600;
      text-decoration: none;
      font-size: 0.9rem;
      transition: color 0.25s ease;
    }

    .register-link:hover {
      color: #1e3a8a;
    }

    mat-spinner {
      display: inline-block;
      vertical-align: middle;
      margin-right: 8px;
    }

    .login-totp-hint {
      margin: -4px 0 12px;
      font-size: 0.85rem;
      color: #334155;
      line-height: 1.4;
    }

    .forgot-link:focus-visible,
    .register-link:focus-visible,
    .submit-btn:focus-visible {
      outline: 3px solid #1e3a8a;
      outline-offset: 3px;
    }

    .google-totp-box {
      margin-top: 16px;
      padding: 16px;
      border-radius: 12px;
      background: rgba(30, 64, 175, 0.06);
      border: 1px solid rgba(30, 64, 175, 0.12);
    }

    .google-totp-submit {
      width: 100%;
      margin-top: 8px;
    }

    /* Modo oscuro: misma paleta que el resto de la app (evita texto claro sobre tarjeta blanca). */
    :host-context(html.app-dark-theme) .login-wrapper {
      background: linear-gradient(165deg, #0c1220 0%, #141b2d 45%, #0f1419 100%);
    }

    :host-context(html.app-dark-theme) .login-card {
      background: #18181b;
      border: 1px solid rgba(255, 255, 255, 0.1);
      box-shadow: var(--app-shadow-lg);
      color: #f8fafc;
    }

    :host-context(html.app-dark-theme) .submit-btn.mat-primary {
      --mat-button-protected-container-color: #1e3a8a;
      --mat-button-protected-label-text-color: #fff;
    }

    :host-context(html.app-dark-theme) .login-card input::placeholder {
      color: var(--app-text-muted);
      opacity: 1;
    }

    :host-context(html.app-dark-theme) .login-card .mat-mdc-form-field {
      --mdc-outlined-text-field-input-text-color: var(--app-text-primary);
      --mdc-outlined-text-field-label-text-color: var(--app-text-secondary);
      --mdc-outlined-text-field-hover-label-text-color: var(--app-text-primary);
      --mdc-outlined-text-field-focus-label-text-color: var(--app-text-secondary);
      --mdc-outlined-text-field-outline-color: var(--app-border);
      --mdc-outlined-text-field-hover-outline-color: rgba(148, 163, 184, 0.45);
      --mdc-outlined-text-field-focus-outline-color: #818cf8;
      --mat-form-field-outlined-label-text-color: var(--app-text-secondary);
      --mat-form-field-outlined-label-text-populated-color: var(--app-text-secondary);
      --mat-form-field-error-text-color: #fca5a5;
      --mat-form-field-hint-text-color: #e2e8f0;
      --mdc-outlined-text-field-label-text-color: #e2e8f0;
      --mat-form-field-outlined-label-text-color: #e2e8f0;
    }

    :host-context(html.app-dark-theme) .login-card ::ng-deep .mdc-notched-outline__leading,
    :host-context(html.app-dark-theme) .login-card ::ng-deep .mdc-notched-outline__trailing {
      border-color: #cbd5e1 !important;
    }

    :host-context(html.app-dark-theme) .login-card ::ng-deep .mat-mdc-form-field:focus-within .mdc-notched-outline__leading,
    :host-context(html.app-dark-theme) .login-card ::ng-deep .mat-mdc-form-field:focus-within .mdc-notched-outline__trailing {
      border-color: #93c5fd !important;
      border-width: 2px !important;
    }

    :host-context(html.app-dark-theme) .login-title {
      color: #f8fafc;
    }

    :host-context(html.app-dark-theme) .hero-headline {
      color: var(--app-text-primary);
    }

    :host-context(html.app-dark-theme) .hero-lead {
      color: var(--app-text-secondary);
    }

    :host-context(html.app-dark-theme) .login-tagline {
      color: #a5b4fc;
    }

    :host-context(html.app-dark-theme) .login-subtitle {
      color: var(--app-text-secondary);
    }

    :host-context(html.app-dark-theme) .referral-banner {
      color: #e0e7ff;
      background: rgba(99, 102, 241, 0.12);
      border: 1px solid var(--app-border);
    }

    :host-context(html.app-dark-theme) .login-divider span {
      color: var(--app-text-muted);
    }

    :host-context(html.app-dark-theme) .forgot-link,
    :host-context(html.app-dark-theme) .register-link {
      color: var(--app-text-secondary);
    }

    :host-context(html.app-dark-theme) .forgot-link:hover,
    :host-context(html.app-dark-theme) .register-link:hover {
      color: #c7d2fe;
    }

    :host-context(html.app-dark-theme) .login-totp-hint {
      color: var(--app-text-secondary);
    }

    :host-context(html.app-dark-theme) .google-totp-box {
      background: rgba(99, 102, 241, 0.12);
      border-color: rgba(129, 140, 248, 0.35);
    }

    :host-context(html.app-dark-theme) .google-fallback-btn {
      color: var(--app-text-primary);
      background: rgba(255, 255, 255, 0.06);
      border-color: var(--app-border);
    }

    :host-context(html.app-dark-theme) .google-fallback-btn:hover {
      background: rgba(255, 255, 255, 0.1);
    }

    :host-context(html.app-dark-theme) .google-wait {
      color: #c7d2fe;
    }

    :host-context(html.app-dark-theme) .scroll-down-btn {
      background: rgba(26, 34, 44, 0.92);
      color: #c7d2fe;
      border: 1px solid var(--app-border);
      box-shadow: var(--app-shadow-md);
    }

    :host-context(html.app-dark-theme) .scroll-down-btn:hover {
      background: rgba(36, 46, 60, 0.98);
      color: #e0e7ff;
    }
  `]
})
export class LoginComponent implements OnInit, AfterViewInit {
  @ViewChild('googleButtonRef') googleButtonRef!: ElementRef<HTMLDivElement>;
  form: FormGroup;
  loading = false;
  /** Petición a la API en curso tras elegir una cuenta de Google. */
  readonly googleLoading = signal(false);
  readonly totpStep = signal(false);
  /** La contraseña es correcta pero el email aún no está confirmado (SEC-05). */
  readonly emailNotVerified = signal(false);
  resendingVerification = false;
  readonly googleTotpStep = signal(false);
  googleTotpCode = '';
  private pendingGoogleToken: string | null = null;
  private googleLoginSub: Subscription | null = null;
  private destroyed = false;
  private googlePaintFrame = 0;
  /** renderButton de Google no se puede llamar dos veces: la segunda deja el botón en blanco. */
  private googleButtonMounted = false;
  /** La última cuenta elegida gana: una respuesta tardía de un intento anterior no pisa la sesión. */
  private googleAttempt = 0;
  private readonly acceptGoogleCredential = (credential: string): void => {
    this.onGoogleCredential(credential);
  };
  readonly referralToken = signal<string | null>(null);
  readonly registerLinkQueryParams = computed(() => {
    const r = this.referralToken();
    return r ? { ref: r } : {};
  });
  /** Valor fijo para evitar que el chunk lazy reciba un environment sin googleClientId; el botón real siempre se muestra. */
  readonly googleClientId = DEFAULT_GOOGLE_CLIENT_ID;
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);

  constructor(
    private fb: FormBuilder,
    private auth: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    private snackBar: MatSnackBar
  ) {
    this.form = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', Validators.required],
      totpCode: [''],
    });
    this.ensureGoogleScript();
    this.destroyRef.onDestroy(() => {
      this.destroyed = true;
      if (gisCredentialHandler === this.acceptGoogleCredential) {
        gisCredentialHandler = null;
      }
      this.googleLoginSub?.unsubscribe();
    });
  }

  isSixDigits(v: string): boolean {
    return /^\d{6}$/.test((v || '').trim());
  }

  private isTotpRequiredError(err: unknown): boolean {
    const e = err as { error?: { message?: string; detail?: string } };
    const msg = e?.error?.message ?? e?.error?.detail;
    return msg === 'TOTP_REQUERIDO';
  }

  private isEmailNotVerifiedError(err: unknown): boolean {
    const e = err as { error?: { message?: string; detail?: string } };
    const msg = e?.error?.message ?? e?.error?.detail;
    return msg === 'EMAIL_NO_VERIFICADO';
  }

  resendVerification(): void {
    const email = String(this.form.get('email')?.value ?? '').trim();
    if (!email || this.resendingVerification) return;
    this.resendingVerification = true;
    const done = () => {
      this.resendingVerification = false;
      this.snackBar.open(
        this.translate.instant('auth.login.verificationResent'),
        this.translate.instant('common.close'),
        { duration: 5000 },
      );
    };
    this.auth.resendVerification(email).subscribe({ next: done, error: done });
  }

  ngOnInit(): void {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((qp) => {
      const raw = qp.get('ref');
      this.referralToken.set(raw?.trim() ? raw.trim() : null);
    });
    if (this.auth.isAuthenticated()) {
      this.router.navigate(['/dashboard']);
    }
  }

  ngAfterViewInit(): void {
    if (!this.googleClientId) {
      console.warn('[Login] googleClientId vacío: no se cargará el botón de Google. Usa http://localhost:4200 y configura environment.googleClientId.');
    } else {
      this.scheduleGoogleButton();
    }
    this.translate.onLangChange.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (this.googleClientId && document.getElementById('google-gsi')) {
        this.googleButtonMounted = false;
        this.scheduleGoogleButton(true);
      }
    });
  }

  /** Locale del widget de Google (alineado al idioma de la app). */
  private googleButtonLocale(): string {
    const c = this.translate.getCurrentLang() ?? 'es';
    const m: Record<string, string> = { es: 'es', en: 'en', fr: 'fr', ro: 'ro', uk: 'uk' };
    return m[c] ?? 'es';
  }

  /** Empieza la descarga de Google en cuanto existe la pantalla, sin esperar al pintado del botón. */
  private ensureGoogleScript(): void {
    const scriptId = 'google-gsi';
    const existing = document.getElementById(scriptId);
    if (existing) {
      if (!googleIdApi()) {
        existing.addEventListener('load', () => this.scheduleGoogleButton(), { once: true });
      }
      return;
    }
    const script = document.createElement('script');
    script.id = scriptId;
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => this.scheduleGoogleButton();
    script.onerror = () => console.error('[Login] Error al cargar el script de Google Identity.');
    document.head.appendChild(script);
  }

  private scheduleGoogleButton(force = false): void {
    if (this.destroyed) return;
    cancelAnimationFrame(this.googlePaintFrame);
    this.googlePaintFrame = requestAnimationFrame(() => {
      if (!this.destroyed) this.renderGoogleButton(force);
    });
  }

  private renderGoogleButton(force = false): void {
    const api = googleIdApi();
    const host = this.googleButtonRef?.nativeElement;
    if (!api || !host || (this.googleButtonMounted && !force)) {
      return;
    }
    gisCredentialHandler = this.acceptGoogleCredential;
    if (gisInitializedClientId !== this.googleClientId) {
      api.initialize({
        client_id: this.googleClientId,
        callback: onGisCredential,
        auto_select: false,
        button_auto_select: false,
        cancel_on_tap_outside: true,
        // Popup con listado de cuentas. FedCM en Chrome se traga el segundo clic
        // y puede entrar solo con la última cuenta, sin dejar elegir.
        use_fedcm_for_button: false,
        ux_mode: 'popup',
        itp_support: true,
        context: 'signin',
      });
      gisInitializedClientId = this.googleClientId;
    }
    this.googleButtonMounted = true;
    if (force) {
      host.replaceChildren();
    }
    api.renderButton(host, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      text: 'continue_with',
      width: this.googleButtonPixelWidth(),
      locale: this.googleButtonLocale(),
    });
  }

  /** Ancho del botón GSI: en móvil no supera el contenedor (evita desplazar el formulario). */
  private googleButtonPixelWidth(): number {
    const el = this.googleButtonRef?.nativeElement;
    if (!el || typeof el.getBoundingClientRect !== 'function') {
      return 320;
    }
    const w = Math.floor(el.getBoundingClientRect().width);
    if (!w || w < 1) {
      return 320;
    }
    return Math.max(200, Math.min(320, w));
  }

  onGoogleFallback(): void {
    console.warn('[Login] Botón de respaldo pulsado: googleClientId no está configurado en esta sesión.');
    this.snackBar.open(
      this.translate.instant('auth.login.snackbarGoogleClient'),
      this.translate.instant('common.close'),
      { duration: 4000 },
    );
  }

  onGoogleCredential(idToken: string): void {
    console.log('[Login] Credencial de Google recibida, llamando a la API...');
    this.pendingGoogleToken = idToken;
    this.googleTotpStep.set(false);
    this.googleTotpCode = '';
    this.callGoogleLogin(idToken);
  }

  private callGoogleLogin(idToken: string, totpCode?: string): void {
    const attempt = ++this.googleAttempt;
    this.googleLoginSub?.unsubscribe();
    this.googleLoading.set(true);
    this.googleLoginSub = this.auth.loginWithGoogle(idToken, totpCode).subscribe({
      next: () => {
        if (attempt !== this.googleAttempt) return;
        console.log('[Login] Inicio con Google correcto.');
        this.googleLoading.set(false);
        this.googleTotpStep.set(false);
        this.pendingGoogleToken = null;
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        if (attempt !== this.googleAttempt) return;
        this.googleLoading.set(false);
        console.error('[Login] Error al iniciar con Google:', err?.status, err?.error ?? err?.message, err);
        if (this.isTotpRequiredError(err)) {
          this.googleTotpStep.set(true);
          return;
        }
        const msg = this.googleLoginErrorMessage(err);
        this.snackBar.open(msg, this.translate.instant('common.close'), { duration: 5000 });
      },
    });
  }

  private googleLoginErrorMessage(err: unknown): string {
    const httpErr = err as HttpErrorResponse;
    if (httpErr?.status === 0 || httpErr?.status === 502 || httpErr?.status === 503 || httpErr?.status === 504) {
      return (
        httpErr?.error?.message ??
        httpErr?.error?.detail ??
        this.translate.instant('auth.login.googleNetworkError')
      );
    }
    return (
      httpErr?.error?.message ??
      httpErr?.error?.detail ??
      httpErr?.message ??
      this.translate.instant('auth.login.googleLoginError')
    );
  }

  submitGoogleTotp(): void {
    const token = this.pendingGoogleToken;
    if (!token || !this.isSixDigits(this.googleTotpCode)) return;
    this.callGoogleLogin(token, this.googleTotpCode.trim());
  }

  onSubmit(): void {
    const step = this.totpStep();
    if (!step) {
      const emailCtrl = this.form.get('email');
      const passCtrl = this.form.get('password');
      if (emailCtrl?.invalid || passCtrl?.invalid) {
        this.form.markAllAsTouched();
        return;
      }
    } else {
      this.form.get('totpCode')?.setValidators([Validators.required, Validators.pattern(/^\d{6}$/)]);
      this.form.get('totpCode')?.updateValueAndValidity({ emitEvent: false });
      if (this.form.get('totpCode')?.invalid) {
        this.form.get('totpCode')?.markAsTouched();
        return;
      }
    }

    this.loading = true;
    const raw = this.form.getRawValue();
    this.auth
      .login({
        email: raw.email,
        password: raw.password,
        totpCode: step ? raw.totpCode.trim() : undefined,
      })
      .subscribe({
        next: () => {
          this.loading = false;
          this.totpStep.set(false);
          this.router.navigate(['/dashboard']);
        },
        error: (err) => {
          this.loading = false;
          if (this.isEmailNotVerifiedError(err)) {
            this.emailNotVerified.set(true);
            this.snackBar.open(
              this.translate.instant('auth.login.emailNotVerified'),
              this.translate.instant('common.close'),
              { duration: 6000 },
            );
            return;
          }
          this.emailNotVerified.set(false);
          if (err?.status === 0 || err?.status === 502 || err?.status === 503 || err?.status === 504) {
            this.snackBar.open(
              this.translate.instant('shell.snackbarServerError'),
              this.translate.instant('common.close'),
              { duration: 5000 },
            );
            return;
          }
          if (!step && this.isTotpRequiredError(err)) {
            this.totpStep.set(true);
            this.form.get('totpCode')?.setValidators([Validators.required, Validators.pattern(/^\d{6}$/)]);
            this.form.get('totpCode')?.updateValueAndValidity({ emitEvent: false });
            this.snackBar.open(
              this.translate.instant('auth.login.snackbarTotpApp'),
              this.translate.instant('common.close'),
              { duration: 4500 },
            );
            return;
          }
          this.snackBar.open(
            err.error?.message || err.error?.detail || this.translate.instant('auth.login.invalidCredentials'),
            this.translate.instant('common.close'),
            {
              duration: 4000,
            },
          );
        },
      });
  }
}
