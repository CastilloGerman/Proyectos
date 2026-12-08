import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { describe, expect, it } from 'vitest';
import { AuthService } from './auth.service';
import { homeGuard } from './home.guard';

describe('homeGuard', () => {
  it('keeps the landing when there is no session', () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { isAuthenticated: signal(false) } }],
    });
    const result = TestBed.runInInjectionContext(() => homeGuard({} as never, {} as never));
    expect(result).toBe(true);
  });

  it('sends an active session to the dashboard without activating the landing', () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { isAuthenticated: signal(true) } }],
    });
    const result = TestBed.runInInjectionContext(() => homeGuard({} as never, {} as never));
    const router = TestBed.inject(Router);
    expect(result).toBeInstanceOf(UrlTree);
    expect(router.serializeUrl(result as UrlTree)).toBe('/dashboard');
  });
});
