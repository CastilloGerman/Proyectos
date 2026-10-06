import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { PresupuestoIaBorradorResponse, PresupuestoIaRequestError } from '../../core/models/presupuesto-ia.model';
import { PresupuestoIaService } from '../../core/services/presupuesto-ia.service';
import { PresupuestoIaPanelComponent } from './presupuesto-ia-panel.component';

describe('PresupuestoIaPanelComponent', () => {
  let fixture: ComponentFixture<PresupuestoIaPanelComponent>;
  let component: PresupuestoIaPanelComponent;
  const draft = {
    clienteId: null,
    clienteNombre: null,
    clienteTelefono: null,
    transcripcion: '',
    items: [],
    notaAdicional: null,
  } satisfies PresupuestoIaBorradorResponse;
  const service = { generarBorrador: vi.fn() };
  const auth = { canMutate: () => true };

  beforeEach(async () => {
    vi.clearAllMocks();
    service.generarBorrador.mockReturnValue(of(draft));
    await TestBed.configureTestingModule({
      imports: [PresupuestoIaPanelComponent, NoopAnimationsModule, TranslateModule.forRoot()],
      providers: [
        { provide: PresupuestoIaService, useValue: service },
        { provide: AuthService, useValue: auth },
      ],
    }).compileComponents();

    const translations = {
      title: 'Describe la obra',
      descriptionLabel: 'Descripción',
      charCount: '{{count}} / 8.000 caracteres',
      generate: 'Generar con IA',
      generating: 'Preparando borrador…',
      progress: 'Organizando',
      draftReady: 'Borrador listo',
      disabled: 'IA desactivada',
      quotaHourly: 'Límite horario',
      quotaDaily: 'Límite diario',
      quotaAttempts: 'Límite de intentos',
      quotaProvider: 'Cuota del proveedor',
      providerError: 'Error del proveedor',
      tooLong: 'Texto demasiado largo',
      forbidden: 'Sin permiso',
      unauthorized: 'Sesión caducada',
      invalidRequest: 'Solicitud no válida',
      genericError: 'Error genérico',
    };
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('es', { budQuick: { aiPanel: translations, ai: { confirmOverwrite: '¿Reemplazar partidas?' } } });
    translate.setFallbackLang('es');
    translate.use('es');

    fixture = TestBed.createComponent(PresupuestoIaPanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => vi.restoreAllMocks());

  it('emits the unpersisted draft with the optional client id', () => {
    const output = vi.fn();
    component.borradorGenerado.subscribe(output);
    component.texto = 'Pintar cocina';
    component.clientId = 7;

    component.generar();

    expect(service.generarBorrador).toHaveBeenCalledWith({ texto: 'Pintar cocina', clienteId: 7 });
    expect(output).toHaveBeenCalledWith(draft);
  });

  it.each([
    ['disabled', 'IA desactivada'],
    ['quota-hourly', 'Límite horario'],
    ['quota-daily', 'Límite diario'],
    ['quota-attempts', 'Límite de intentos'],
    ['quota-provider', 'Cuota del proveedor'],
    ['provider', 'Error del proveedor'],
  ] as const)('shows and focuses the %s error while keeping the description', (kind, expected) => {
    vi.spyOn(window, 'setTimeout').mockImplementation(((handler: TimerHandler) => {
      if (typeof handler === 'function') handler();
      return 0;
    }) as typeof window.setTimeout);
    service.generarBorrador.mockReturnValue(throwError(() => new PresupuestoIaRequestError(kind, 503)));
    component.texto = 'Mantener este texto';
    fixture.detectChanges();
    const status = fixture.nativeElement.querySelector('#ia-status') as HTMLElement;
    const focus = vi.spyOn(status, 'focus');

    component.generar();
    fixture.detectChanges();

    expect(component.texto).toBe('Mantener este texto');
    expect(component.errorMessage).toBe(expected);
    expect(status.getAttribute('role')).toBe('alert');
    expect(status.getAttribute('aria-live')).toBe('polite');
    expect(focus).toHaveBeenCalledOnce();
    if (kind === 'disabled') {
      expect(component.desactivada).toBe(true);
      expect((fixture.nativeElement.querySelector('.ai-generate') as HTMLButtonElement).disabled).toBe(true);
    }
  });

  it('prevents overlapping requests and emits the first response once', () => {
    const pending = new Subject<PresupuestoIaBorradorResponse>();
    service.generarBorrador.mockReturnValue(pending);
    const output = vi.fn();
    component.borradorGenerado.subscribe(output);
    component.texto = 'Trabajo';

    component.generar();
    component.generar();

    expect(service.generarBorrador).toHaveBeenCalledOnce();
    pending.next(draft);
    pending.complete();
    expect(output).toHaveBeenCalledOnce();
    expect(component.loading).toBe(false);
  });

  it('enforces the 8,000-character limit and displays the live count', () => {
    component.texto = 'x'.repeat(8001);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('#ia-char-count').textContent).toContain('8001');
    expect((fixture.nativeElement.querySelector('.ai-generate') as HTMLButtonElement).disabled).toBe(true);
    component.generar();
    expect(service.generarBorrador).not.toHaveBeenCalled();

    component.texto = 'x'.repeat(8000);
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('.ai-generate') as HTMLButtonElement).disabled).toBe(false);
  });

  it('asks before overwriting and preserves manual work when the user cancels', () => {
    component.texto = 'Nuevo borrador';
    component.hasExistingItems = true;
    vi.spyOn(window, 'confirm').mockReturnValue(false);

    component.generar();

    expect(window.confirm).toHaveBeenCalledOnce();
    expect(service.generarBorrador).not.toHaveBeenCalled();
    expect(component.texto).toBe('Nuevo borrador');
  });
});
