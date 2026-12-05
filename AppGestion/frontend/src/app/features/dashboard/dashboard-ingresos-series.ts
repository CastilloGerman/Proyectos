/** Ingresos por mes para el gráfico (nombre del mes/año y total facturado). */
export interface IngresoPorMes {
  name: string;
  value: number;
  /** Clave YYYY-MM para detalle / interacción. */
  key?: string;
}

export type ChartIngresosMode = 'ultimoMes' | 'anio';

export interface FacturaParaSerie {
  fechaCreacion: string;
  total?: number | null;
}

export function countFacturasInMonth(
  facturas: readonly FacturaParaSerie[],
  year: number,
  monthIndex0: number,
): number {
  let n = 0;
  for (const f of facturas) {
    const d = new Date(f.fechaCreacion);
    if (d.getFullYear() === year && d.getMonth() === monthIndex0) n++;
  }
  return n;
}

export function computeIngresosYear(
  facturas: readonly FacturaParaSerie[],
  year: number,
  etiquetaMes: (monthIndex0: number) => string,
): IngresoPorMes[] {
  const result: IngresoPorMes[] = [];
  for (let m = 0; m < 12; m++) {
    const key = `${year}-${String(m + 1).padStart(2, '0')}`;
    let total = 0;
    for (const f of facturas) {
      const d = new Date(f.fechaCreacion);
      if (d.getFullYear() === year && d.getMonth() === m) {
        total += f.total ?? 0;
      }
    }
    result.push({ name: etiquetaMes(m), value: total, key });
  }
  return result;
}

export function computeUltimoMesNatural(
  facturas: readonly FacturaParaSerie[],
  ahora: Date,
  etiquetaMes: (monthIndex0: number) => string,
): IngresoPorMes[] {
  const target = new Date(ahora.getFullYear(), ahora.getMonth() - 1, 1);
  const y = target.getFullYear();
  const m = target.getMonth();
  const key = `${y}-${String(m + 1).padStart(2, '0')}`;
  let total = 0;
  for (const f of facturas) {
    const d = new Date(f.fechaCreacion);
    if (d.getFullYear() === y && d.getMonth() === m) {
      total += f.total ?? 0;
    }
  }
  const name = `${etiquetaMes(m)} ${y}`;
  return [{ name, value: total, key }];
}

export function computeIngresosChartData(
  facturas: readonly FacturaParaSerie[],
  mode: ChartIngresosMode,
  year: number,
  ahora: Date,
  etiquetaMes: (monthIndex0: number) => string,
): IngresoPorMes[] {
  if (mode === 'ultimoMes') {
    return computeUltimoMesNatural(facturas, ahora, etiquetaMes);
  }
  return computeIngresosYear(facturas, year, etiquetaMes);
}
