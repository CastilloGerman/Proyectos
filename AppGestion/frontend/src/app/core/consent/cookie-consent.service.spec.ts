import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { CookieConsentService, isConsentExpired } from './cookie-consent.service';

describe('CookieConsentService (SEC-32)', () => {
  beforeEach(() => {
    localStorage.removeItem('cookie_consent');
    TestBed.resetTestingModule();
  });

  it('sin decisión previa el estado es null (la analítica no se carga)', () => {
    expect(TestBed.inject(CookieConsentService).status()).toBeNull();
  });

  it('accept() persiste la decisión y la fecha', () => {
    const before = Date.now();
    const svc = TestBed.inject(CookieConsentService);
    svc.accept();
    expect(svc.status()).toBe('accepted');
    const stored = JSON.parse(localStorage.getItem('cookie_consent') ?? '');
    expect(stored.status).toBe('accepted');
    expect(new Date(stored.at).getTime()).toBeGreaterThanOrEqual(before);
  });

  it('reject() persiste la decisión y la fecha', () => {
    const svc = TestBed.inject(CookieConsentService);
    svc.reject();
    expect(svc.status()).toBe('rejected');
    const stored = JSON.parse(localStorage.getItem('cookie_consent') ?? '');
    expect(stored.status).toBe('rejected');
    expect(typeof stored.at).toBe('string');
  });

  it('ignora valores desconocidos en localStorage', () => {
    localStorage.setItem('cookie_consent', 'whatever');
    expect(TestBed.inject(CookieConsentService).status()).toBeNull();
  });

  it('un valor antiguo sin fecha no cuenta como decisión', () => {
    localStorage.setItem('cookie_consent', 'accepted');
    expect(TestBed.inject(CookieConsentService).status()).toBeNull();
  });

  it('recupera una decisión reciente', () => {
    localStorage.setItem(
      'cookie_consent',
      JSON.stringify({ status: 'accepted', at: new Date().toISOString() }),
    );
    expect(TestBed.inject(CookieConsentService).status()).toBe('accepted');
  });

  it('a los 24 meses la decisión caduca y el banner vuelve a mostrarse', () => {
    localStorage.setItem(
      'cookie_consent',
      JSON.stringify({ status: 'accepted', at: '2020-01-15T00:00:00.000Z' }),
    );
    expect(TestBed.inject(CookieConsentService).status()).toBeNull();
  });

  it('caduca al cumplirse exactamente 24 meses y no antes', () => {
    const decided = new Date('2024-06-15T12:00:00.000Z');
    const limit = new Date(decided.getTime());
    limit.setMonth(limit.getMonth() + 24);
    expect(isConsentExpired(decided.toISOString(), limit.getTime() - 1)).toBe(false);
    expect(isConsentExpired(decided.toISOString(), limit.getTime())).toBe(true);
  });
});
