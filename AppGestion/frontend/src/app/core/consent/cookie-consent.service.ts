import { Injectable, signal } from '@angular/core';

export type CookieConsentStatus = 'accepted' | 'rejected';

const STORAGE_KEY = 'cookie_consent';
const CONSENT_MONTHS = 24;

interface StoredConsent {
  status: CookieConsentStatus;
  at: string;
}

/**
 * SEC-32: estado del consentimiento de cookies/analítica. La analítica de terceros solo se carga cuando el usuario
 * ha aceptado de forma explícita; "rechazar" y "sin decidir" equivalen a no cargarla.
 * La decisión caduca a los 24 meses.
 */
@Injectable({ providedIn: 'root' })
export class CookieConsentService {
  private readonly _status = signal<CookieConsentStatus | null>(this.read());

  /** `null` = todavía no ha decidido, o la decisión ya caducó (se muestra el banner). */
  readonly status = this._status.asReadonly();

  accept(): void {
    this.write('accepted');
  }

  reject(): void {
    this.write('rejected');
  }

  private read(): CookieConsentStatus | null {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
      if (!raw) {
        return null;
      }
      const parsed = JSON.parse(raw) as Partial<StoredConsent>;
      if (parsed?.status !== 'accepted' && parsed?.status !== 'rejected') {
        return null;
      }
      if (typeof parsed.at !== 'string' || isConsentExpired(parsed.at)) {
        return null;
      }
      return parsed.status;
    } catch {
      return null;
    }
  }

  private write(status: CookieConsentStatus): void {
    const stored: StoredConsent = { status, at: new Date().toISOString() };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    } catch {
      // almacenamiento no disponible: el estado vive solo en memoria durante la sesión
    }
    this._status.set(status);
  }
}

/** La decisión caduca al cumplirse 24 meses desde la fecha guardada. */
export function isConsentExpired(decidedAtIso: string, nowMs: number = Date.now()): boolean {
  const decided = new Date(decidedAtIso);
  if (Number.isNaN(decided.getTime())) {
    return true;
  }
  const limit = new Date(decided.getTime());
  limit.setMonth(limit.getMonth() + CONSENT_MONTHS);
  return nowMs >= limit.getTime();
}
