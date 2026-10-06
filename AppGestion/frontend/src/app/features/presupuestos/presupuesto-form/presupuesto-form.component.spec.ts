import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatSnackBar } from '@angular/material/snack-bar';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { By } from '@angular/platform-browser';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../core/auth/auth.service';
import { PresupuestoIaBorradorResponse } from '../../../core/models/presupuesto-ia.model';
import { Presupuesto } from '../../../core/models/presupuesto.model';
import { ClienteService } from '../../../core/services/cliente.service';
import { MaterialService } from '../../../core/services/material.service';
import { PresupuestoIaService } from '../../../core/services/presupuesto-ia.service';
import { PresupuestoService } from '../../../core/services/presupuesto.service';
import { PresupuestoIaPanelComponent } from '../../../shared/presupuesto-ia-panel/presupuesto-ia-panel.component';
import { PresupuestoFormComponent } from './presupuesto-form.component';

describe('PresupuestoFormComponent AI draft flow', () => {
  let fixture: ComponentFixture<PresupuestoFormComponent>;
  let component: PresupuestoFormComponent;
  const client = { id: 7, nombre: 'Cliente prueba', telefono: '', email: '', direccion: '', dni: '', fechaCreacion: '' };
  const material = { id: 3, nombre: 'Pintura blanca', precioUnitario: 10, unidadMedida: 'l' };
  const presupuestoService = {
    getCondicionesDisponibles: vi.fn(() => of([])),
    getMisCondicionesPredeterminadas: vi.fn(() => of([])),
    create: vi.fn(() => of({ id: 12, clienteId: 7, items: [], total: 20 })),
    update: vi.fn(() => of({ id: 12, clienteId: 7, items: [], total: 20 })),
  };
  const clienteService = {
    getAll: vi.fn(() => of([client])),
    create: vi.fn(() => of(client)),
    createProvisional: vi.fn(() => of(client)),
  };
  const materialService = {
    getAll: vi.fn(() => of([material])),
    getTopUsados: vi.fn(() => of([material])),
  };
  const iaService = { generarBorrador: vi.fn() };
  const authService = { canMutate: () => true };
  const snackBar = { open: vi.fn() };
  const route = {
    snapshot: {
      paramMap: convertToParamMap({}),
      queryParamMap: convertToParamMap({}),
    },
  };

  beforeEach(async () => {
    window.localStorage.clear();
    vi.clearAllMocks();
    presupuestoService.getCondicionesDisponibles.mockReturnValue(of([]));
    presupuestoService.getMisCondicionesPredeterminadas.mockReturnValue(of([]));
    presupuestoService.create.mockReturnValue(of({ id: 12, clienteId: 7, items: [], total: 20 }));
    clienteService.getAll.mockReturnValue(of([client]));
    materialService.getAll.mockReturnValue(of([material]));
    materialService.getTopUsados.mockReturnValue(of([material]));

    await TestBed.configureTestingModule({
      imports: [PresupuestoFormComponent, NoopAnimationsModule, TranslateModule.forRoot()],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: route },
        { provide: PresupuestoService, useValue: presupuestoService },
        { provide: ClienteService, useValue: clienteService },
        { provide: MaterialService, useValue: materialService },
        { provide: PresupuestoIaService, useValue: iaService },
        { provide: AuthService, useValue: authService },
        { provide: MatSnackBar, useValue: snackBar },
      ],
    }).compileComponents();
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('es', {
      common: { close: 'Cerrar', create: 'Crear', save: 'Guardar', cancel: 'Cancelar' },
      budQuick: {
        aiPendingBlock: 'Revisa antes de guardar',
        ai: {
          pendingSummary: 'Pendientes {{price}} precio, {{quantity}} cantidad, {{review}} revisión',
          confirmSafe: 'Confirmar {{count}} seguras',
          safeDialogTitle: 'Revisa las sugerencias seguras',
          safeDialogDescription: 'Comprueba descripción, material y precio antes de confirmar.',
          confirmAllSafe: 'Confirmar todas',
          cancelSafe: 'Cancelar',
          confirmSuggestion: 'Confirmar sugerencia',
          suggested: 'Sugerida por IA · pendiente de revisar',
          reviewed: 'Sugerencia revisada',
          missingPrice: 'Falta precio',
          missingQuantity: 'Falta cantidad',
          clientSuggestion: 'Cliente sugerido',
          useClient: 'Usar cliente',
          createProvisional: 'Crear cliente provisional',
        },
        aiPanel: {
          title: 'Describe la obra',
          sentWarning: 'Este presupuesto ya se envió al cliente. Se sustituirán las partidas.',
          nonPendingWarning: 'Este presupuesto ya no está pendiente. Se sustituirán las partidas.',
        },
        aiHelp: {
          title: '¿Cómo funciona "Crear con IA"?',
          step1: 'Describe la obra con tus palabras.',
          step2: 'La IA genera un borrador.',
          step3: 'Revisa antes de guardar.',
          note: 'Evita incluir datos personales.',
        },
      },
      budgetForm: {
        new: 'Nuevo presupuesto',
        edit: 'Editar presupuesto',
        materialsTitle: 'Materiales',
        manualTasksTitle: 'Tareas manuales',
        addMaterial: 'Añadir material',
        addManualTask: 'Añadir tarea',
        customerModeLabel: 'Cliente',
        modeExisting: 'Existente',
        modeNew: 'Nuevo',
        customerLabel: 'Cliente',
        statusLabel: 'Estado',
        vatIncluded: 'IVA incluido',
        selectMaterialPlaceholder: 'Selecciona',
        materialDescPh: 'Descripción',
        manualDescPh: 'Descripción',
        costSummaryTitle: 'Resumen',
        subtotalItems: 'Subtotal',
        baseVat: 'Base',
        vat21: 'IVA',
        total: 'Total',
        discountSectionTitle: 'Descuentos',
        discountPct: 'Descuento %',
        discountEur: 'Descuento €',
        discountBeforeVat: 'Antes de IVA',
      },
      factForm: {
        material: 'Material', description: 'Descripción', qty: 'Cantidad', unitPrice: 'Precio', vatShort: 'IVA',
      },
      snack: {
        budgetNeedClient: 'Elige cliente',
        budgetNeedLine: 'Añade línea',
        budgetSaveFail: 'Error al guardar',
        budgetSavedCreated: 'Guardado',
      },
      cliList: { tooltipDelete: 'Eliminar' },
    });
    translate.setFallbackLang('es');
    translate.use('es');

    fixture = TestBed.createComponent(PresupuestoFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => vi.restoreAllMocks());

  it('applies generated draft lines and blocks saving until price, quantity and review are complete', () => {
    const draft = iaDraft();
    const panel = fixture.debugElement.query(By.directive(PresupuestoIaPanelComponent))
      .componentInstance as PresupuestoIaPanelComponent;
    panel.borradorGenerado.emit(draft);
    component.form.patchValue({ clienteId: client.id });
    fixture.detectChanges();

    expect(component.materialItems.length).toBe(1);
    expect(component.manualItems.length).toBe(1);
    expect(component.materialItems.at(0).get('tareaManual')?.value).toBe('Pintar pared');
    expect(component.manualItems.at(0).get('iaSugerida')?.value).toBe(true);
    expect(component.botonCrearDeshabilitado()).toBe(true);
    component.onSubmit();
    expect(presupuestoService.create).not.toHaveBeenCalled();

    component.manualItems.at(0).patchValue({ precioUnitario: 25, cantidad: 3 });
    component.actualizarPrecioIa(component.manualItems, 0);
    component.actualizarCantidadIa(component.manualItems, 0);
    component.confirmarSugerenciaIa(component.materialItems, 0);
    component.confirmarSugerenciaIa(component.manualItems, 0);
    expect(component.pendientesIa()).toEqual({ precio: 0, cantidad: 0, revision: 0 });
    expect(component.botonCrearDeshabilitado()).toBe(false);
    component.onSubmit();
    expect(presupuestoService.create).toHaveBeenCalledOnce();
  });

  it('blocks saving a complete AI suggestion until the user explicitly confirms it', () => {
    component.form.patchValue({ clienteId: client.id });
    component.cargarBorradorIa(iaDraft({
      items: [{
        ...iaDraft().items[0],
        confianza: 'alta',
        cantidad: 2,
        precioUnitario: 10,
        faltaPrecio: false,
        cantidadDudosa: false,
      }],
    }));
    fixture.detectChanges();

    expect(component.pendientesIa()).toEqual({ precio: 0, cantidad: 0, revision: 1 });
    expect(component.botonCrearDeshabilitado()).toBe(true);
    component.onSubmit();
    expect(presupuestoService.create).not.toHaveBeenCalled();

    component.confirmarSugerenciaIa(component.materialItems, 0);
    expect(component.botonCrearDeshabilitado()).toBe(false);
    component.onSubmit();
    expect(presupuestoService.create).toHaveBeenCalledOnce();
  });

  it('keeps existing lines when overwrite is declined and displays the translated help', () => {
    component.materialItems.at(0).patchValue({ tareaManual: 'Línea existente', materialId: material.id });
    fixture.detectChanges();
    const panel = fixture.debugElement.query(By.directive(PresupuestoIaPanelComponent))
      .componentInstance as PresupuestoIaPanelComponent;
    panel.texto = 'Nuevo borrador';
    panel.hasExistingItems = component.hayTrabajoEditado();
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    panel.generar();

    expect(iaService.generarBorrador).not.toHaveBeenCalled();
    expect(component.materialItems.at(0).get('tareaManual')?.value).toBe('Línea existente');
    expect(fixture.nativeElement.textContent).toContain('¿Cómo funciona "Crear con IA"?');
    expect(fixture.nativeElement.textContent).toContain('Evita incluir datos personales.');
  });

  it('keeps the AI panel available while editing and confirms before replacing existing tasks', () => {
    component.isEdit = true;
    component.materialItems.at(0).patchValue({ tareaManual: 'Trabajo existente', materialId: material.id });
    fixture.detectChanges();
    const panel = fixture.debugElement.query(By.directive(PresupuestoIaPanelComponent))
      .componentInstance as PresupuestoIaPanelComponent;
    panel.texto = 'Nuevo texto';
    vi.spyOn(window, 'confirm').mockReturnValue(false);

    panel.generar();

    expect(panel.hasExistingItems).toBe(true);
    expect(window.confirm).toHaveBeenCalledOnce();
    expect(iaService.generarBorrador).not.toHaveBeenCalled();
    expect(component.materialItems.at(0).get('tareaManual')?.value).toBe('Trabajo existente');
  });

  it.each([
    ['a sent estimate', { enviadoAt: '2026-10-01T10:00:00Z', estado: 'Pendiente' }, 'ya se envió'],
    ['an estimate outside pending state', { enviadoAt: null, estado: 'Aceptado' }, 'ya no está pendiente'],
  ] as const)('shows an explicit warning and the overwrite confirmation for %s', (_label, details, warning) => {
    component.isEdit = true;
    component.presupuestoActual = {
      id: 12,
      clienteId: client.id,
      clienteNombre: client.nombre,
      enviadoAt: details.enviadoAt,
      fechaCreacion: '2026-10-01',
      subtotal: 20,
      iva: 4.2,
      total: 24.2,
      ivaHabilitado: true,
      estado: details.estado,
      items: [],
    } satisfies Presupuesto;
    component.form.patchValue({ estado: details.estado });
    component.materialItems.at(0).patchValue({ tareaManual: 'Trabajo guardado', materialId: material.id });
    fixture.detectChanges();
    const panel = fixture.debugElement.query(By.directive(PresupuestoIaPanelComponent))
      .componentInstance as PresupuestoIaPanelComponent;
    panel.texto = 'Nuevo borrador';
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.overwrite-warning')?.textContent).toContain(warning);
    expect(panel.warningMessage).toContain(warning);
    panel.generar();

    expect(window.confirm).toHaveBeenCalledOnce();
    expect(iaService.generarBorrador).not.toHaveBeenCalled();
    expect(component.materialItems.at(0).get('tareaManual')?.value).toBe('Trabajo guardado');
  });

  it('sets the AI panel focus from the ia=1 route query parameter', async () => {
    fixture.destroy();
    route.snapshot.queryParamMap = convertToParamMap({ ia: '1' });
    fixture = TestBed.createComponent(PresupuestoFormComponent);
    component = fixture.componentInstance;
    fixture.detectChanges(false);
    await new Promise((resolve) => setTimeout(resolve, 1));

    const textarea = fixture.nativeElement.querySelector('.ia-section textarea') as HTMLTextAreaElement;
    expect(component.focusAiOnInit).toBe(true);
    expect(document.activeElement).toBe(textarea);
  });

  it('renders AI-provided descriptions as text, not HTML', () => {
    const draft = iaDraft({
      items: [{
        ...iaDraft().items[0],
        materialId: null,
        materialNombre: null,
        tareaManual: '<img src=x onerror=alert(1)>',
      }],
    });
    component.cargarBorradorIa(draft);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    expect((fixture.nativeElement.querySelector('input[formcontrolname="tareaManual"]') as HTMLInputElement).value)
      .toBe('<img src=x onerror=alert(1)>');
  });

  it('shows a confirmation summary before confirming safe catalog suggestions', async () => {
    component.cargarBorradorIa(iaDraft({
      items: [{
        ...iaDraft().items[0],
        materialId: material.id,
        materialNombre: material.nombre,
        tareaManual: 'Pintar pared',
        cantidad: 2,
        precioUnitario: 10,
        confianza: 'alta',
        faltaPrecio: false,
        cantidadDudosa: false,
      }],
    }));
    fixture.detectChanges();
    expect(component.cantidadSegurasPorConfirmar()).toBe(1);

    component.abrirConfirmacionSeguras();
    await new Promise((resolve) => setTimeout(resolve, 1));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('dialog')?.textContent).toContain('Pintar pared');
    expect(component.materialItems.at(0).get('iaRevisada')?.value).toBe(false);
    component.confirmarTodasSeguras();
    expect(component.materialItems.at(0).get('iaRevisada')?.value).toBe(true);
  });

  it('refreshes an AI line price from the selected catalogue material without bypassing review', () => {
    component.cargarBorradorIa(iaDraft({
      items: [{
        ...iaDraft().items[0],
        materialId: material.id,
        materialNombre: material.nombre,
        precioUnitario: 0,
        cantidad: 2,
        faltaPrecio: true,
        cantidadDudosa: false,
      }],
    }));

    component.onMaterialSelect(0, material.id);

    expect(component.materialItems.at(0).get('precioUnitario')?.value).toBe(material.precioUnitario);
    expect(component.materialItems.at(0).get('faltaPrecio')?.value).toBe(false);
    expect(component.materialItems.at(0).get('iaRevisada')?.value).toBe(false);
    expect(component.pendientesIa().revision).toBe(1);
  });
});

function iaDraft(overrides: Partial<PresupuestoIaBorradorResponse> = {}): PresupuestoIaBorradorResponse {
  return {
    clienteId: null,
    clienteNombre: null,
    clienteTelefono: null,
    transcripcion: 'Trabajo',
    items: [
      {
        materialId: 3,
        materialNombre: 'Pintura blanca',
        tareaManual: 'Pintar pared',
        cantidad: 2,
        precioUnitario: 10,
        unidad: 'l',
        aplicaIva: true,
        descuentoPorcentaje: 0,
        descuentoFijo: 0,
        visiblePdf: true,
        confianza: 'alta',
        faltaPrecio: false,
        cantidadDudosa: false,
      },
      {
        materialId: null,
        materialNombre: null,
        tareaManual: 'Instalar lavabo',
        cantidad: null,
        precioUnitario: 0,
        unidad: 'ud',
        aplicaIva: true,
        descuentoPorcentaje: 0,
        descuentoFijo: 0,
        visiblePdf: true,
        confianza: 'baja',
        faltaPrecio: true,
        cantidadDudosa: true,
      },
    ],
    notaAdicional: null,
    ...overrides,
  };
}
