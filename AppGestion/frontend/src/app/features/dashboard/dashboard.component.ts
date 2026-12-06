import { AfterViewInit, ChangeDetectorRef, Component, DestroyRef, NgZone, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { PresupuestoService } from '../../core/services/presupuesto.service';
import { FacturaService } from '../../core/services/factura.service';
import { MaterialService } from '../../core/services/material.service';
import { GastoService } from '../../core/services/gasto.service';
import { AuthService } from '../../core/auth/auth.service';
import { Presupuesto } from '../../core/models/presupuesto.model';
import { Factura } from '../../core/models/factura.model';
import { Material } from '../../core/models/material.model';
import { Gasto } from '../../core/models/gasto.model';
import { EstadoBadgeComponent } from '../../shared/estado-badge/estado-badge.component';
import { FacturaParcialImporteDialogComponent } from '../../shared/factura-parcial-importe-dialog/factura-parcial-importe-dialog.component';
import { catchError, finalize, of } from 'rxjs';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { computeFacturaStats as estadisticasFactura, type FacturaStats, type SaludCobros } from './dashboard-factura-stats';
import {
  computeGastoTrimestreStats as estadisticasGastoTrimestre,
  gastoTotal as totalDeGasto,
  parseLocalDate as fechaLocalGasto,
  type GastoTrimestreStats,
} from './dashboard-gasto-trimestre';
import {
  computeIngresosChartData as seriesIngresos,
  countFacturasInMonth as contarFacturasEnMes,
  type IngresoPorMes,
} from './dashboard-ingresos-series';
import { computePresupuestoStats as estadisticasPresupuesto, type PresupuestoStats } from './dashboard-presupuesto-stats';
import { computeTopClientes as rankTopClientes, type TopCliente } from './dashboard-top-clientes';
import {
  chartHitRectWidth as hitAnchoGrafico,
  chartHitRectX as hitXGrafico,
  chartLabelX as etiquetaXGrafico,
  chartMaxValue as maximoGrafico,
  chartStepX as pasoGrafico,
  chartTotal as totalGrafico,
  chartWidth as anchoGrafico,
  chartYearOptions as aniosGrafico,
  chartYTicks as marcasGrafico,
  ingresosAreaPath as areaGrafico,
  ingresosLinePath as trazoGrafico,
  monthDrillMonthIndex as indiceMesDrill,
  ultimoMesBarRect as rectUltimoMes,
} from './dashboard-chart-geometry';

export type { IngresoPorMes } from './dashboard-ingresos-series';

export type { TopCliente } from './dashboard-top-clientes';

@Component({
    selector: 'app-dashboard',
    imports: [
        CommonModule,
        MatCardModule,
        MatButtonModule,
        MatIconModule,
        MatProgressBarModule,
        MatTooltipModule,
        MatButtonToggleModule,
        MatFormFieldModule,
        MatSelectModule,
        MatDialogModule,
        MatSnackBarModule,
        RouterLink,
        EstadoBadgeComponent,
        TranslateModule,
    ],
    templateUrl: './dashboard.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit, AfterViewInit {
  cargandoPresupuestos = true;
  cargandoFacturas = true;
  cargandoMateriales = true;
  cargandoGastos = true;
  presupuestosCount = 0;
  facturasCount = 0;
  presupuestoStats: PresupuestoStats = {
    pendientes: 0,
    aceptados: 0,
    enEjecucion: 0,
    rechazados: 0,
    totalValor: 0,
  };
  facturaStats: FacturaStats = {
    pagadas: 0,
    noPagadas: 0,
    parciales: 0,
    totalFacturado: 0,
    totalCobrado: 0,
    totalPendiente: 0,
  };
  saludCobros: SaludCobros = {
    vencidas: 0,
    importeVencido: 0,
    proximasAVencer: 0,
    importeProximas: 0,
    ratioCobro: 0,
  };
  recentPresupuestos: Presupuesto[] = [];
  recentFacturas: Factura[] = [];
  recentGastos: Gasto[] = [];
  gastoTrimestreStats: GastoTrimestreStats = {
    year: new Date().getFullYear(),
    trimestre: 1,
    count: 0,
    totalBase: 0,
    totalIva: 0,
    totalConIva: 0,
  };
  /** Datos del gráfico según modo (último mes natural o 12 meses del año elegido). */
  ingresosPorMes: IngresoPorMes[] = [];
  /** Vista: un mes natural anterior o año completo. */
  chartIngresosMode: 'ultimoMes' | 'anio' = 'anio';
  /** Año del gráfico en modo «Año». */
  selectedChartYear = new Date().getFullYear();
  hoveredChartMonth: number | null = null;
  monthDrill: { label: string; value: number; facturasCount: number; key: string } | null = null;
  /** Top clientes por frecuencia (presupuestos + facturas). */
  topClientes: TopCliente[] = [];
  /** Top materiales más utilizados (desde API). */
  topMateriales: Material[] = [];
  private allPresupuestos: Presupuesto[] = [];
  private allFacturas: Factura[] = [];

  actualizandoPresupuestoId: number | null = null;
  actualizandoFacturaId: number | null = null;

  readonly auth = inject(AuthService);

  private readonly estadosPresupuestoCatalogo = ['Pendiente', 'Aceptado', 'Rechazado', 'En ejecución'];
  private readonly estadosPagoFacturaCatalogo = ['No Pagada', 'Parcial', 'Pagada'];

  /** Ancho útil para el área (viewBox 620). */
  get chartWidth(): number {
    return anchoGrafico();
  }

  get chartStepX(): number {
    return pasoGrafico(this.ingresosPorMes.length, this.chartIngresosMode);
  }

  get chartTotal(): number {
    return totalGrafico(this.ingresosPorMes.map((d) => d.value));
  }

  get monthDrillInvoiceLine(): string {
    if (!this.monthDrill) return '';
    const c = this.monthDrill.facturasCount;
    const key = c === 1 ? 'dashboard.drillInvoiceCount1' : 'dashboard.drillInvoiceCountN';
    return this.translate.instant(key, { count: c });
  }

  /** Abreviaturas de mes (i18n) para ejes del gráfico. */
  private readonly monthShortKeys = [
    'jan',
    'feb',
    'mar',
    'apr',
    'may',
    'jun',
    'jul',
    'aug',
    'sep',
    'oct',
    'nov',
    'dec',
  ] as const;

  private monthShort(monthIndex0: number): string {
    const key = this.monthShortKeys[monthIndex0];
    return key ? this.translate.instant(`dashboard.month.${key}`) : '';
  }

  private refreshMonthDrillLabel(): void {
    if (!this.monthDrill?.key) return;
    const parts = this.monthDrill.key.split('-').map(Number);
    const y = parts[0];
    const mm = parts[1];
    if (y === undefined || mm === undefined || Number.isNaN(y) || Number.isNaN(mm)) return;
    const label = `${this.monthShort(mm - 1)} ${y}`;
    this.monthDrill = { ...this.monthDrill, label };
  }

  get chartYearOptions(): number[] {
    return aniosGrafico(new Date());
  }

  get monthDrillMonthIndex(): number | null {
    return indiceMesDrill(this.monthDrill?.key, this.ingresosPorMes.map((d) => d.key));
  }

  get ultimoMesBarRect(): { x: number; y: number; width: number; height: number } | null {
    return rectUltimoMes(this.chartIngresosMode, this.ingresosPorMes.map((d) => d.value));
  }

  /** Valor máximo del eje Y para la escala. */
  get chartMaxValue(): number {
    return maximoGrafico(this.ingresosPorMes.map((d) => d.value));
  }

  /** Marcas del eje Y: valor, posición y etiqueta formateada. */
  get chartYTicks(): { value: number; y: number; label: string }[] {
    return marcasGrafico(this.ingresosPorMes.map((d) => d.value));
  }

  /** Trazo de la curva de ingresos (solo modo año). */
  get ingresosLinePath(): string {
    return trazoGrafico(this.chartIngresosMode, this.ingresosPorMes.map((d) => d.value));
  }

  /** Área bajo la curva de ingresos (solo modo año). */
  get ingresosAreaPath(): string {
    return areaGrafico(this.chartIngresosMode, this.ingresosPorMes.map((d) => d.value));
  }

  constructor(
    private presupuestoService: PresupuestoService,
    private facturaService: FacturaService,
    private materialService: MaterialService,
    private gastoService: GastoService,
    private cdr: ChangeDetectorRef,
    private ngZone: NgZone,
    private translate: TranslateService,
    private destroyRef: DestroyRef,
    private dialog: MatDialog,
    private snackBar: MatSnackBar,
  ) {}

  ngOnInit(): void {
    this.translate.onLangChange.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (this.allFacturas.length) {
        this.ingresosPorMes = this.computeIngresosChartData(this.allFacturas);
      }
      this.refreshMonthDrillLabel();
      this.cdr.detectChanges();
    });
    this.presupuestoService.getAll().pipe(
      takeUntilDestroyed(this.destroyRef),
      catchError(() => this.emptyAfterLoadFail<Presupuesto>('snack.estimatesLoadFail')),
      finalize(() => {
        this.cargandoPresupuestos = false;
        this.scheduleLayoutRefresh();
      }),
    ).subscribe((presupuestos) => {
      this.allPresupuestos = presupuestos;
      this.presupuestosCount = presupuestos.length;
      this.recentPresupuestos = [...presupuestos]
        .sort((a, b) => new Date(b.fechaCreacion).getTime() - new Date(a.fechaCreacion).getTime())
        .slice(0, 5);
      this.computePresupuestoStats(presupuestos);
      this.computeTopClientes();
    });

    this.facturaService.getAll().pipe(
      takeUntilDestroyed(this.destroyRef),
      catchError(() => this.emptyAfterLoadFail<Factura>('snack.invoiceLoadFail')),
      finalize(() => {
        this.cargandoFacturas = false;
        this.scheduleLayoutRefresh();
      }),
    ).subscribe((facturas) => {
      this.allFacturas = facturas;
      this.facturasCount = facturas.length;
      this.recentFacturas = [...facturas]
        .sort((a, b) => new Date(b.fechaCreacion).getTime() - new Date(a.fechaCreacion).getTime())
        .slice(0, 5);
      this.computeFacturaStats(facturas);
      this.ingresosPorMes = this.computeIngresosChartData(facturas);
      this.computeTopClientes();
    });

    this.materialService.getTopUsados().pipe(
      takeUntilDestroyed(this.destroyRef),
      catchError(() => this.emptyAfterLoadFail<Material>('snack.materialsLoadFail')),
      finalize(() => {
        this.cargandoMateriales = false;
      }),
    ).subscribe((materiales) => {
      this.topMateriales = materiales;
    });

    this.gastoService.getAll().pipe(
      takeUntilDestroyed(this.destroyRef),
      catchError(() => this.emptyAfterLoadFail<Gasto>('gastos.loadFail')),
      finalize(() => {
        this.cargandoGastos = false;
      }),
    ).subscribe((gastos) => {
      this.recentGastos = [...gastos]
        .sort((a, b) => this.parseLocalDate(b.fecha).getTime() - this.parseLocalDate(a.fecha).getTime())
        .slice(0, 5);
      this.gastoTrimestreStats = this.computeGastoTrimestreStats(gastos);
    });
  }

  gastoTotal(g: Gasto): number {
    return totalDeGasto(g);
  }

  private computeGastoTrimestreStats(gastos: Gasto[]): GastoTrimestreStats {
    return estadisticasGastoTrimestre(gastos, new Date());
  }

  private parseLocalDate(isoDate: string): Date {
    return fechaLocalGasto(isoDate);
  }

  ngAfterViewInit(): void {
    this.scheduleLayoutRefresh();
  }

  private emptyAfterLoadFail<T>(key: string) {
    this.snackBar.open(this.translate.instant(key), this.translate.instant('common.close'), { duration: 5000 });
    return of<T[]>([]);
  }

  /**
   * Tras login el sidenav y las fuentes de iconos pueden no estar listas en el primer paint;
   * MatProgressBar y barras flex a veces quedan con ancho 0 hasta un resize.
   */
  private scheduleLayoutRefresh(): void {
    this.ngZone.runOutsideAngular(() => {
      const bump = () =>
        this.ngZone.run(() => {
          window.dispatchEvent(new Event('resize'));
          this.cdr.markForCheck();
        });
      const afterPaint = () => requestAnimationFrame(() => requestAnimationFrame(bump));
      if (typeof document !== 'undefined' && document.fonts?.ready) {
        void document.fonts.ready.then(afterPaint);
      } else {
        afterPaint();
      }
    });
  }

  private computeTopClientes(): void {
    this.topClientes = rankTopClientes(this.allPresupuestos, this.allFacturas);
  }

  private computePresupuestoStats(presupuestos: Presupuesto[]): void {
    this.presupuestoStats = estadisticasPresupuesto(presupuestos);
  }

  private computeFacturaStats(facturas: Factura[]): void {
    const { facturaStats, saludCobros } = estadisticasFactura(facturas, new Date());
    this.facturaStats = facturaStats;
    this.saludCobros = saludCobros;
  }

  chartLabelX(i: number): number {
    return etiquetaXGrafico(i, this.chartIngresosMode, this.ingresosPorMes.length);
  }

  chartHitRectX(i: number): number {
    return hitXGrafico(i, this.ingresosPorMes.length, this.chartIngresosMode);
  }

  chartHitRectWidth(): number {
    return hitAnchoGrafico(this.ingresosPorMes.length, this.chartIngresosMode);
  }

  chartMonthTooltip(i: number): string {
    const item = this.ingresosPorMes[i];
    if (!item?.key) return '';
    const n = this.countFacturasInMonthKey(item.key);
    const invoiceWord = this.translate.instant(n === 1 ? 'dashboard.invoiceSingular' : 'dashboard.invoicePlural');
    return this.translate.instant('dashboard.chartMonthTooltip', {
      month: item.name,
      year: String(this.selectedChartYear),
      amount: item.value.toFixed(2),
      count: n,
      invoiceWord,
    });
  }

  onChartIngresosModeChange(mode: 'ultimoMes' | 'anio'): void {
    this.chartIngresosMode = mode;
    this.monthDrill = null;
    this.hoveredChartMonth = null;
    this.ingresosPorMes = this.computeIngresosChartData(this.allFacturas);
  }

  onChartYearChange(year: number): void {
    this.selectedChartYear = year;
    this.monthDrill = null;
    this.hoveredChartMonth = null;
    this.ingresosPorMes = this.computeIngresosChartData(this.allFacturas);
  }

  onChartMonthHover(i: number): void {
    this.hoveredChartMonth = i;
  }

  onChartMonthLeave(): void {
    this.hoveredChartMonth = null;
  }

  onChartMonthClick(ev: MouseEvent, i: number): void {
    ev.preventDefault();
    ev.stopPropagation();
    this.selectMonthDetail(i);
  }

  selectMonthDetail(i: number): void {
    if (this.chartIngresosMode !== 'anio') return;
    const item = this.ingresosPorMes[i];
    if (!item?.key) return;
    const [y, m] = item.key.split('-').map(Number);
    const count = this.countFacturasInMonth(y, m - 1);
    this.monthDrill = {
      label: `${this.monthShort(m - 1)} ${y}`,
      value: item.value,
      facturasCount: count,
      key: item.key,
    };
  }

  clearMonthDrill(): void {
    this.monthDrill = null;
  }

  countFacturasInMonthKey(key?: string): number {
    if (!key) return 0;
    const [y, mm] = key.split('-').map(Number);
    return this.countFacturasInMonth(y, mm - 1);
  }

  private countFacturasInMonth(year: number, monthIndex0: number): number {
    return contarFacturasEnMes(this.allFacturas, year, monthIndex0);
  }

  private computeIngresosChartData(facturas: Factura[]): IngresoPorMes[] {
    return seriesIngresos(
      facturas,
      this.chartIngresosMode,
      this.selectedChartYear,
      new Date(),
      (monthIndex0) => this.monthShort(monthIndex0),
    );
  }

  otrosEstadosPresupuesto(actual: string): string[] {
    const a = (actual ?? '').trim();
    return this.estadosPresupuestoCatalogo.filter((e) => !this.equivalentesEstadoEjecucionUi(e, a));
  }

  otrosEstadosPago(actual: string): string[] {
    const n = (x: string) => (x ?? '').trim().toLowerCase();
    const a = n(actual);
    return this.estadosPagoFacturaCatalogo.filter((e) => n(e) !== a);
  }

  cambiarEstadoPresupuesto(p: Presupuesto, nuevo: string): void {
    const actual = (p.estado ?? '').trim();
    if (this.equivalentesEstadoEjecucionUi(nuevo, actual)) return;

    this.actualizandoPresupuestoId = p.id;
    this.presupuestoService.actualizarEstado(p.id, nuevo).subscribe({
      next: (updated) => {
        this.actualizandoPresupuestoId = null;
        this.patchPresupuestoReciente(updated);
        this.snackBar.open(
          this.translate.instant('snack.estimateStatus', { status: updated.estado }),
          this.closeLbl(),
          { duration: 2500 },
        );
      },
      error: (err) => this.snackEstadoError(err, () => (this.actualizandoPresupuestoId = null)),
    });
  }

  cambiarEstadoFactura(f: Factura, nuevo: string): void {
    if (f.anulada) return;
    const n = (x: string) => (x ?? '').trim().toLowerCase();
    if (n(nuevo) === n(f.estadoPago ?? '')) return;

    if (nuevo === 'Parcial') {
      this.dialog
        .open(FacturaParcialImporteDialogComponent, {
          width: '440px',
          maxWidth: '95vw',
          data: {
            totalFactura: f.total,
            numeroFactura: f.numeroFactura,
            clienteNombre: f.clienteNombre,
            importeSugerido: f.montoCobrado,
          },
        })
        .afterClosed()
        .subscribe((importe: number | undefined) => {
          if (importe == null) return;
          this.ejecutarActualizacionEstadoFactura(f, nuevo, importe);
        });
      return;
    }

    this.ejecutarActualizacionEstadoFactura(f, nuevo);
  }

  private ejecutarActualizacionEstadoFactura(f: Factura, nuevo: string, montoParcial?: number): void {
    this.actualizandoFacturaId = f.id;
    this.facturaService.actualizarEstadoPago(f.id, nuevo, montoParcial).subscribe({
      next: (updated) => {
        this.actualizandoFacturaId = null;
        this.patchFacturaReciente(updated);
        this.snackBar.open(
          this.translate.instant('snack.paymentStatusUpdated', { status: updated.estadoPago }),
          this.closeLbl(),
          { duration: 2500 },
        );
      },
      error: (err) => this.snackEstadoError(err, () => (this.actualizandoFacturaId = null)),
    });
  }

  private equivalentesEstadoEjecucionUi(a: string, b: string): boolean {
    const ej = ['en ejecución', 'en ejecucion'];
    const la = a.trim().toLowerCase();
    const lb = b.trim().toLowerCase();
    if (ej.includes(la) && ej.includes(lb)) return true;
    return la === lb;
  }

  private patchPresupuestoReciente(updated: Presupuesto): void {
    const patch = (list: Presupuesto[]) => {
      const idx = list.findIndex((x) => x.id === updated.id);
      if (idx >= 0) {
        list[idx] = { ...list[idx], estado: updated.estado };
      }
    };
    patch(this.allPresupuestos);
    patch(this.recentPresupuestos);
    this.recentPresupuestos = [...this.recentPresupuestos];
    this.computePresupuestoStats(this.allPresupuestos);
    this.cdr.markForCheck();
  }

  private patchFacturaReciente(updated: Factura): void {
    const patch = (list: Factura[]) => {
      const idx = list.findIndex((x) => x.id === updated.id);
      if (idx >= 0) {
        list[idx] = {
          ...list[idx],
          estadoPago: updated.estadoPago,
          montoCobrado: updated.montoCobrado,
        };
      }
    };
    patch(this.allFacturas);
    patch(this.recentFacturas);
    this.recentFacturas = [...this.recentFacturas];
    this.computeFacturaStats(this.allFacturas);
    this.ingresosPorMes = this.computeIngresosChartData(this.allFacturas);
    this.cdr.markForCheck();
  }

  private snackEstadoError(err: { error?: { message?: string; detail?: string } }, onDone: () => void): void {
    onDone();
    const msgRaw = err.error?.message ?? err.error?.detail ?? '';
    const fb = this.translate.instant('snack.statusUpdateFail');
    const msg = typeof msgRaw === 'string' && msgRaw.trim() ? msgRaw.trim() : fb;
    this.snackBar.open(msg, this.closeLbl(), { duration: 5000 });
  }

  private closeLbl(): string {
    return this.translate.instant('common.close');
  }
}
