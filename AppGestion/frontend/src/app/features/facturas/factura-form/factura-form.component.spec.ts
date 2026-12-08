import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../core/auth/auth.service';
import { Factura } from '../../../core/models/factura.model';
import { ClienteService } from '../../../core/services/cliente.service';
import { ConfigService } from '../../../core/services/config.service';
import { FacturaService } from '../../../core/services/factura.service';
import { MaterialService } from '../../../core/services/material.service';
import { PresupuestoService } from '../../../core/services/presupuesto.service';
import { FacturaFormComponent } from './factura-form.component';
import { provideTranslateTesting } from '../../../testing/translate-testing';

describe('FacturaFormComponent payment link', () => {
  let fixture: ComponentFixture<FacturaFormComponent>;
  const facturaService = { getById: vi.fn(), generarEnlacePago: vi.fn() };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FacturaFormComponent, HttpClientTestingModule, NoopAnimationsModule],
      providers: [...provideTranslateTesting(), 
        provideRouter([]),
        { provide: ActivatedRoute, useValue: {
          paramMap: of(convertToParamMap({ id: '5' })),
          snapshot: { paramMap: convertToParamMap({ id: '5' }), queryParamMap: convertToParamMap({}) },
        } },
        { provide: Router, useValue: { navigate: vi.fn() } },
        { provide: AuthService, useValue: { canMutate: () => true } },
        { provide: FacturaService, useValue: facturaService },
        { provide: ConfigService, useValue: { getEmpresa: () => of({ nif: null }) } },
        { provide: ClienteService, useValue: { getAll: () => of([]) } },
        { provide: PresupuestoService, useValue: { getAll: () => of([]) } },
        { provide: MaterialService, useValue: { getAll: () => of([]) } },
        { provide: MatSnackBar, useValue: { open: vi.fn() } },
      ],
    }).compileComponents();
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('es', {
      factForm: {
        stripeTitle: 'Enlace de pago (Stripe)',
        genLink: 'Generar enlace de pago',
        renewLink: 'Renovar enlace de pago',
      },
    });
    translate.use('es');
  });

  function render(f: Partial<Factura>): HTMLElement {
    facturaService.getById.mockReturnValue(of(factura(f)));
    fixture = TestBed.createComponent(FacturaFormComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('hides the payment link section and any stored link when the feature is disabled', () => {
    const el = render({ paymentLinkEnabled: false, paymentLinkUrl: 'https://checkout.stripe.test/antiguo' });

    expect(el.querySelector('.cobros-section')).toBeTruthy();
    expect(el.querySelector('.payment-link-section')).toBeNull();
    expect(el.textContent).not.toContain('Generar enlace de pago');
    expect(el.textContent).not.toContain('Renovar enlace de pago');
    expect(el.textContent).not.toContain('https://checkout.stripe.test/antiguo');
    expect(fixture.componentInstance.paymentLinkUrl).toBeNull();
  });

  it('hides the section when the server does not send the flag', () => {
    const el = render({ paymentLinkUrl: null });

    expect(el.querySelector('.payment-link-section')).toBeNull();
  });

  it('shows the generate button when the feature is enabled', () => {
    const el = render({ paymentLinkEnabled: true, paymentLinkUrl: null });

    const section = el.querySelector('.payment-link-section');
    expect(section).toBeTruthy();
    expect(section?.textContent).toContain('Enlace de pago (Stripe)');
    const button = Array.from(section!.querySelectorAll('button'))
      .find((b) => b.textContent?.includes('Generar enlace de pago'));
    expect(button).toBeTruthy();
  });

  it('shows the stored link and the renew button when the feature is enabled', () => {
    const el = render({ paymentLinkEnabled: true, paymentLinkUrl: 'https://checkout.stripe.test/vigente' });

    const section = el.querySelector('.payment-link-section');
    expect(section?.querySelector('.payment-url')?.textContent).toContain('https://checkout.stripe.test/vigente');
    expect(section?.textContent).toContain('Renovar enlace de pago');
  });
});

function factura(overrides: Partial<Factura>): Factura {
  return {
    id: 5,
    numeroFactura: 'F-2026-0005',
    clienteId: 7,
    clienteNombre: 'Cliente',
    fechaCreacion: '2026-12-01T10:00:00',
    fechaExpedicion: '2026-12-01',
    subtotal: 100,
    iva: 21,
    total: 121,
    ivaHabilitado: true,
    metodoPago: 'Transferencia',
    estadoPago: 'No Pagada',
    items: [{ id: 1, descripcion: 'Línea', cantidad: 1, precioUnitario: 100, aplicaIva: true, tipoIva: 21 }],
    cobros: [],
    anulada: false,
    ...overrides,
  };
}
