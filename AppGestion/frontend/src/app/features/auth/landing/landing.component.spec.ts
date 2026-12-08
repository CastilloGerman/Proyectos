import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Meta, Title } from '@angular/platform-browser';
import { TranslateService } from '@ngx-translate/core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LandingComponent } from './landing.component';
import { provideTranslateTesting } from '../../../testing/translate-testing';

describe('LandingComponent', () => {
  let fixture: ComponentFixture<LandingComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LandingComponent],
      providers: [...provideTranslateTesting(), provideRouter([]), Title, Meta],
    }).compileComponents();

    const translate = TestBed.inject(TranslateService);
    const es = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'src', 'assets', 'i18n', 'es.json'), 'utf8'));
    translate.setTranslation('es', es);
    translate.setFallbackLang('es');
    translate.use('es');

    fixture = TestBed.createComponent(LandingComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    document.head.querySelector('link[rel="canonical"]')?.remove();
    document.head.querySelectorAll('[data-landing-meta]').forEach((node) => node.remove());
    TestBed.resetTestingModule();
  });

  it('shows the trial call to action, the example mark and the no-card line', () => {
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Probar 90 días gratis');
    expect(text).toContain('Sin tarjeta. Solo pagas si decides suscribirte.');
    expect(text).toContain('Datos ficticios');
    expect(text).not.toContain('Ejemplo');
    expect(text).toContain('9,99 € al mes');
    expect(text).toContain('90 € al año');
    expect(text).toContain('Soporte directo');
    expect(text).toContain('Cómo funciona');
    expect(text).toContain('PDF de ejemplo');
    expect(text).toContain('Para quién es');
    expect(text).toContain('Qué incluye');
    expect(text).toContain('Documentos');
    expect(text).toContain('De la obra al código');
    expect(text).toContain('Qué pasa al terminar la prueba');
    expect(text).toContain('Se puede usar en el móvil');
    expect(text).toContain('Cómo se protege la cuenta');
    expect(text).not.toContain('auth.landing.');
  });

  it('points the primary action to register and the secondary one to login', () => {
    const links = [...fixture.nativeElement.querySelectorAll('a')].map((a: HTMLAnchorElement) => a.getAttribute('href'));
    expect(links).toContain('/register');
    expect(links).toContain('/login');
    expect(links).toContain('https://www.linkedin.com/in/germancastillo-tuc1998');
    expect(fixture.nativeElement.querySelector('.example')).toBeNull();
  });

  it('sets the canonical URL on the home page', () => {
    const canonical = document.head.querySelector('link[rel="canonical"]');
    expect(canonical?.getAttribute('href')).toBe('https://noemiweb.com/');
  });
});
