import { Component, DestroyRef, OnDestroy, OnInit, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { debounceTime, firstValueFrom, forkJoin, map, startWith } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { DomSanitizer, SafeResourceUrl, SafeUrl } from '@angular/platform-browser';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ConfigService, PlantillasPdfPreviewPayload } from '../../../core/services/config.service';
import { AuthService } from '../../../core/auth/auth.service';
import { PresupuestoService } from '../../../core/services/presupuesto.service';
import { Empresa } from '../../../core/models/empresa.model';
import {
  CondicionesPresupuestoFormValue,
  PresupuestoCondicionDisponible,
} from '../../../core/models/presupuesto-condiciones.model';
import { CondicionesPresupuestoComponent } from '../../presupuestos/condiciones-presupuesto/condiciones-presupuesto.component';
import {
  PLACEHOLDER_CATALOG,
  PREVIEW_ESCENARIOS_ORDER,
  PREVIEW_MOCK_BY_SCENARIO,
  SAMPLE_LONG_FOOTER_TEXT,
  DocumentPreviewMock,
  PlaceholderDef,
  PlantillaPdfPreviewEscenario,
} from './document-template.models';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

const MAX_PIE = 1000;

const PH_TRANSLATION_KEYS: Record<string, string> = {
  '{{client_name}}': 'acctTpl.ph_client_name',
  '{{client_tax_id}}': 'acctTpl.ph_client_tax_id',
  '{{client_address}}': 'acctTpl.ph_client_address',
  '{{doc_number}}': 'acctTpl.ph_doc_number',
  '{{doc_date}}': 'acctTpl.ph_doc_date',
  '{{subtotal}}': 'acctTpl.ph_subtotal',
  '{{tax_total}}': 'acctTpl.ph_tax_total',
  '{{total}}': 'acctTpl.ph_total',
};

@Component({
    selector: 'app-plantillas-documentos',
    imports: [
        CommonModule,
        FormsModule,
        ReactiveFormsModule,
        RouterLink,
        CondicionesPresupuestoComponent,
        MatCardModule,
        MatButtonModule,
        MatButtonToggleModule,
        MatIconModule,
        MatFormFieldModule,
        MatInputModule,
        MatSelectModule,
        MatProgressSpinnerModule,
        MatSnackBarModule,
        MatTooltipModule,
        TranslatePipe,
    ],
    templateUrl: './plantillas-documentos.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './plantillas-documentos.component.scss'
})
export class PlantillasDocumentosComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly config = inject(ConfigService);
  private readonly auth = inject(AuthService);
  private readonly presupuestoService = inject(PresupuestoService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly destroyRef = inject(DestroyRef);
  private readonly translate = inject(TranslateService);

  private readonly localeTick = toSignal(this.translate.onLangChange.pipe(map(() => Date.now())), {
    initialValue: 0,
  });

  readonly placeholderPresupuesto = computed(() => {
    void this.localeTick();
    return this.translate.instant('acctTpl.placeholderBudget');
  });

  readonly placeholderFactura = computed(() => {
    void this.localeTick();
    return this.translate.instant('acctTpl.placeholderInvoice');
  });

  readonly escenarioOptions = computed(() => {
    void this.localeTick();
    return PREVIEW_ESCENARIOS_ORDER.map((value) => ({
      value,
      label: this.translate.instant(`acctTpl.scenario_${value}`),
    }));
  });

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly savingCondiciones = signal(false);
  readonly loadError = signal(false);
  /** Catálogo de condiciones (API); mismas claves que en el formulario de presupuesto. */
  readonly condicionesCatalogo = signal<PresupuestoCondicionDisponible[]>([]);
  readonly condicionesPresupuestosListo = signal(false);
  condicionesPredModel: CondicionesPresupuestoFormValue = { condicionesActivas: [], notaAdicional: '' };
  readonly maxPie = MAX_PIE;

  /** 0 = presupuesto, 1 = factura */
  readonly previewTabIndex = signal(0);

  /** Vista rápida (HTML) vs PDF generado por la aplicación. */
  readonly previewMode = signal<'html' | 'pdf'>('html');

  /** Perfil de líneas de ejemplo (HTML + mismo PDF al pedir vista exacta). */
  readonly dataProfile = signal<PlantillaPdfPreviewEscenario>('DEFAULT');

  readonly activeMock = computed(() => PREVIEW_MOCK_BY_SCENARIO[this.dataProfile()]);

  readonly pdfPreviewLoading = signal(false);
  readonly pdfPreviewError = signal<string | null>(null);

  pdfSafeUrl: SafeResourceUrl | null = null;
  private pdfObjectUrl: string | null = null;
  private pdfRequestSeq = 0;

  readonly form = this.fb.nonNullable.group({
    notasPiePresupuesto: ['', [Validators.maxLength(MAX_PIE)]],
    notasPieFactura: ['', [Validators.maxLength(MAX_PIE)]],
  });

  private readonly formValue = toSignal(this.form.valueChanges.pipe(startWith(this.form.getRawValue())), {
    initialValue: { notasPiePresupuesto: '', notasPieFactura: '' },
  });

  readonly placeholders = PLACEHOLDER_CATALOG;

  /** Empresa cargada (misma respuesta que GET /config/empresa) para cabecera de la vista rápida. */
  readonly empresaPreview = signal<Empresa | null>(null);
  /** Logo en data URL seguro para <img [src]>. */
  readonly logoPreviewSafeUrl = signal<SafeUrl | null>(null);

  readonly empresaPreviewNombre = computed(() => {
    void this.localeTick();
    const n = this.empresaPreview()?.nombre?.trim();
    return n || this.translate.instant('acctTpl.previewBizDefault');
  });

  readonly empresaPreviewSubline = computed(() => {
    void this.localeTick();
    const e = this.empresaPreview();
    if (!e) {
      return this.translate.instant('acctTpl.previewAddrFallback');
    }
    const parts: string[] = [];
    if (e.direccion?.trim()) {
      parts.push(e.direccion.trim());
    }
    const cpProv = [e.codigoPostal?.trim(), e.provincia?.trim()].filter(Boolean).join(' ');
    if (cpProv) {
      parts.push(cpProv);
    }
    if (e.pais?.trim() && e.pais.trim() !== 'España') {
      parts.push(e.pais.trim());
    }
    if (e.nif?.trim()) {
      parts.push(`${this.translate.instant('acctTpl.previewTaxPrefix')} ${e.nif.trim()}`);
    }
    return parts.length > 0 ? parts.join(' · ') : this.translate.instant('acctTpl.previewAddrFallback');
  });

  readonly previewDocCap = computed(() => {
    void this.localeTick();
    const key = this.previewTabIndex() === 0 ? 'acctTpl.docCapBudget' : 'acctTpl.docCapInv';
    return this.translate.instant(key);
  });

  readonly textoPieVistaPrevia = computed(() => {
    void this.localeTick();
    const idx = this.previewTabIndex();
    const v = this.formValue();
    const mock = this.activeMock();
    const raw = idx === 0 ? v.notasPiePresupuesto : v.notasPieFactura;
    return this.sustituirPlaceholders(raw ?? '', idx === 0 ? 'PRESUPUESTO' : 'FACTURA', mock);
  });

  ngOnInit(): void {
    this.form.valueChanges
      .pipe(debounceTime(320), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (!this.loading() && this.previewMode() === 'pdf') {
          void this.refreshPdfPreview();
        }
      });
    this.cargar();
  }

  ngOnDestroy(): void {
    this.revokePdfUrl();
  }

  get puedeEditar(): boolean {
    return this.auth.canMutate();
  }

  setPreviewMode(mode: 'html' | 'pdf'): void {
    this.previewMode.set(mode);
    if (mode === 'html') {
      this.revokePdfUrl();
      this.pdfPreviewError.set(null);
      this.pdfPreviewLoading.set(false);
    } else {
      void this.refreshPdfPreview();
    }
  }

  onPreviewModeToggle(value: string | null | undefined): void {
    if (value === 'html' || value === 'pdf') {
      this.setPreviewMode(value);
    }
  }

  retryPdfPreview(): void {
    void this.refreshPdfPreview();
  }

  /** Valor del grupo de botones «Presupuesto / Factura» (Material suele usar string). */
  previewDocToggleValue(): string {
    return String(this.previewTabIndex());
  }

  onPickPreviewDocument(value: string | null | undefined): void {
    const n = value === '1' ? 1 : 0;
    this.previewTabIndex.set(n);
    const id = n === 0 ? 'plant-texto-presupuesto' : 'plant-texto-factura';
    queueMicrotask(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    if (this.previewMode() === 'pdf') {
      void this.refreshPdfPreview();
    }
  }

  onEditBlockFocus(which: 0 | 1): void {
    this.previewTabIndex.set(which);
    if (this.previewMode() === 'pdf') {
      void this.refreshPdfPreview();
    }
  }

  onEscenarioChange(value: PlantillaPdfPreviewEscenario): void {
    this.dataProfile.set(value);
    if (this.previewMode() === 'pdf') {
      void this.refreshPdfPreview();
    }
  }

  placeholderBtnLabel(p: PlaceholderDef): string {
    void this.localeTick();
    const k = PH_TRANSLATION_KEYS[p.token];
    return k ? this.translate.instant(k) : p.descripcion;
  }

  tooltipPlaceholder(p: PlaceholderDef): string {
    void this.localeTick();
    return `${this.translate.instant('acctTpl.phTipSuffix')}${p.ejemplo}`;
  }

  copyPlaceholder(p: PlaceholderDef): void {
    void navigator.clipboard.writeText(p.token).then(
      () => {
        this.snackBar.open(this.translate.instant('snack.tplPlaceholderCopied'), this.translate.instant('common.close'), {
          duration: 4000,
        });
      },
      () => {
        this.snackBar.open(
          this.translate.instant('snack.tplPlaceholderCopyFail'),
          this.translate.instant('common.close'),
          { duration: 3500 },
        );
      },
    );
  }

  pegarPieLargoEjemplo(): void {
    const key = this.previewTabIndex() === 0 ? 'notasPiePresupuesto' : 'notasPieFactura';
    this.form.patchValue({ [key]: SAMPLE_LONG_FOOTER_TEXT });
    this.form.markAsDirty();
  }

  fmtEuro(value: number): string {
    return new Intl.NumberFormat(this.dateLocaleTag(), { style: 'currency', currency: 'EUR' }).format(value);
  }

  private dateLocaleTag(): string {
    const lang = (this.translate.getCurrentLang() || 'es').split('-')[0].toLowerCase();
    const map: Record<string, string> = {
      es: 'es-ES',
      en: 'en-GB',
      fr: 'fr-FR',
      ro: 'ro-RO',
      uk: 'uk-UA',
    };
    return map[lang] ?? 'es-ES';
  }

  private sustituirPlaceholders(raw: string, tipo: 'PRESUPUESTO' | 'FACTURA', mock: DocumentPreviewMock): string {
    const docNum = tipo === 'PRESUPUESTO' ? 'PRES-2025-0099' : mock.numeroDocumento;
    const fecha = new Date(mock.fechaEmision + 'T12:00:00').toLocaleDateString(this.dateLocaleTag());
    const mapa: Record<string, string> = {
      '{{client_name}}': mock.clienteNombre,
      '{{client_tax_id}}': mock.clienteNif,
      '{{client_address}}': mock.clienteDireccion,
      '{{doc_number}}': docNum,
      '{{doc_date}}': fecha,
      '{{subtotal}}': this.fmtEuro(mock.subtotal),
      '{{tax_total}}': this.fmtEuro(mock.iva),
      '{{total}}': this.fmtEuro(mock.total),
    };
    let out = raw ?? '';
    for (const [k, v] of Object.entries(mapa)) {
      out = out.split(k).join(v);
    }
    return out;
  }

  cargar(): void {
    this.loadError.set(false);
    this.loading.set(true);
    this.condicionesPresupuestosListo.set(false);
    this.config.getEmpresa().subscribe({
      next: (e: Empresa) => {
        this.form.patchValue({
          notasPiePresupuesto: e.notasPiePresupuesto ?? '',
          notasPieFactura: e.notasPieFactura ?? '',
        });
        this.form.markAsPristine();
        this.applyEmpresaPreview(e);
        this.loading.set(false);
        if (this.previewMode() === 'pdf') {
          void this.refreshPdfPreview();
        }
        forkJoin({
          cat: this.presupuestoService.getCondicionesDisponibles(),
          me: this.auth.refreshUser(),
        }).subscribe({
          next: ({ cat, me }) => {
            this.condicionesCatalogo.set(cat);
            this.condicionesPredModel = {
              condicionesActivas: [...(me?.condicionesPresupuestoPredeterminadas ?? [])],
              notaAdicional: '',
            };
            this.condicionesPresupuestosListo.set(true);
          },
          error: () => {
            this.condicionesCatalogo.set([]);
            this.condicionesPresupuestosListo.set(true);
          },
        });
      },
      error: () => {
        this.loadError.set(true);
        this.loading.set(false);
        this.snackBar.open(this.translate.instant('snack.tplLoadFail'), this.translate.instant('common.close'), {
          duration: 4000,
        });
      },
    });
  }

  guardar(): void {
    if (!this.puedeEditar || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.config
      .patchPlantillasPdf({
        notasPiePresupuesto: v.notasPiePresupuesto.trim() || null,
        notasPieFactura: v.notasPieFactura.trim() || null,
      })
      .subscribe({
        next: () => {
          this.form.markAsPristine();
          this.snackBar.open(this.translate.instant('snack.tplAppliedNextPdf'), this.translate.instant('common.close'), {
            duration: 4500,
          });
          this.saving.set(false);
          if (this.previewMode() === 'pdf') {
            void this.refreshPdfPreview();
          }
        },
        error: (err) => {
          this.saving.set(false);
          const raw = err?.error?.message ?? err?.error?.detail;
          const msg =
            typeof raw === 'string' && String(raw).trim() !== ''
              ? String(raw).trim()
              : this.translate.instant('snack.tplSaveFail');
          this.snackBar.open(msg, this.translate.instant('common.close'), { duration: 5000 });
        },
      });
  }

  guardarCondicionesPredeterminadas(): void {
    if (!this.puedeEditar || this.savingCondiciones()) return;
    this.savingCondiciones.set(true);
    this.presupuestoService.guardarMisCondicionesPredeterminadas(this.condicionesPredModel.condicionesActivas).subscribe({
      next: () => {
        this.auth.refreshUser().subscribe({
          next: () => {
            this.snackBar.open(this.translate.instant('snack.defaultTermsSaved'), this.translate.instant('common.close'), {
              duration: 3000,
            });
            this.savingCondiciones.set(false);
          },
          error: () => {
            this.savingCondiciones.set(false);
            this.snackBar.open(
              this.translate.instant('snack.prefsSavedRefreshFail'),
              this.translate.instant('common.close'),
              { duration: 4000 },
            );
          },
        });
      },
      error: (err) => {
        this.savingCondiciones.set(false);
        const raw = err.error?.message || err.error?.detail;
        const msg =
          typeof raw === 'string' && String(raw).trim() !== ''
            ? String(raw).trim()
            : this.translate.instant('snack.prefsSaveFail');
        this.snackBar.open(msg, this.translate.instant('common.close'), { duration: 5000 });
      },
    });
  }

  private applyEmpresaPreview(e: Empresa): void {
    this.empresaPreview.set(e);
    const b64 = e.logoImagenBase64?.trim();
    if (!b64) {
      this.logoPreviewSafeUrl.set(null);
      return;
    }
    this.logoPreviewSafeUrl.set(this.sanitizer.bypassSecurityTrustUrl(buildImageDataUrlFromBase64(b64)));
  }

  private revokePdfUrl(): void {
    if (this.pdfObjectUrl) {
      URL.revokeObjectURL(this.pdfObjectUrl);
      this.pdfObjectUrl = null;
    }
    this.pdfSafeUrl = null;
  }

  private async refreshPdfPreview(): Promise<void> {
    if (this.previewMode() !== 'pdf' || this.loading()) {
      return;
    }
    const seq = ++this.pdfRequestSeq;
    this.pdfPreviewLoading.set(true);
    this.pdfPreviewError.set(null);
    const v = this.form.getRawValue();
    const idx = this.previewTabIndex();
    const body: PlantillasPdfPreviewPayload = {
      tipo: idx === 0 ? 'PRESUPUESTO' : 'FACTURA',
      notasPie: idx === 0 ? v.notasPiePresupuesto : v.notasPieFactura,
      escenario: this.dataProfile(),
    };
    try {
      const buffer = await firstValueFrom(this.config.postPlantillasPdfPreview(body));
      if (seq !== this.pdfRequestSeq) {
        return;
      }
      this.revokePdfUrl();
      const blob = new Blob([buffer], { type: 'application/pdf' });
      this.pdfObjectUrl = URL.createObjectURL(blob);
      this.pdfSafeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.pdfObjectUrl);
    } catch (e) {
      if (seq !== this.pdfRequestSeq) {
        return;
      }
      this.revokePdfUrl();
      let msg = this.translate.instant('acctTpl.pdfPreviewFailDefault');
      if (e instanceof HttpErrorResponse && e.error instanceof ArrayBuffer) {
        try {
          const t = new TextDecoder().decode(e.error);
          const j = JSON.parse(t) as { message?: string; error?: string };
          if (typeof j.message === 'string') {
            msg = j.message;
          } else if (typeof j.error === 'string') {
            msg = j.error;
          }
        } catch {
          /* ignore */
        }
      }
      this.pdfPreviewError.set(msg);
    } finally {
      if (seq === this.pdfRequestSeq) {
        this.pdfPreviewLoading.set(false);
      }
    }
  }
}

/**
 * Construye una data URL con MIME según la cabecera del binario (PNG/JPEG/GIF/WebP).
 * El API solo envía el Base64 crudo.
 */
function buildImageDataUrlFromBase64(b64: string): string {
  const clean = b64.replace(/\s/g, '');
  try {
    const headLen = Math.min(clean.length, 32);
    const head = clean.substring(0, headLen);
    const padded = head + '='.repeat((4 - (head.length % 4)) % 4);
    const binaryString = atob(padded);
    const n = Math.min(binaryString.length, 12);
    const bytes = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return `data:image/jpeg;base64,${clean}`;
    }
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
      return `data:image/png;base64,${clean}`;
    }
    if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) {
      return `data:image/gif;base64,${clean}`;
    }
    if (
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    ) {
      return `data:image/webp;base64,${clean}`;
    }
  } catch {
    /* ignore */
  }
  return `data:image/png;base64,${clean}`;
}
