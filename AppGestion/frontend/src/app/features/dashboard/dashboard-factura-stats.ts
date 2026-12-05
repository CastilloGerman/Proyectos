export interface FacturaStats {
  pagadas: number;
  noPagadas: number;
  parciales: number;
  totalFacturado: number;
  totalCobrado: number;
  totalPendiente: number;
}

export interface SaludCobros {
  vencidas: number;
  importeVencido: number;
  proximasAVencer: number;
  importeProximas: number;
  ratioCobro: number;
}

export interface FacturaParaStats {
  estadoPago?: string | null;
  total?: number | null;
  montoCobrado?: number | null;
  fechaVencimiento?: string | null;
}

export interface FacturaCobrosResultado {
  facturaStats: FacturaStats;
  saludCobros: SaludCobros;
}

export function computeFacturaStats(facturas: readonly FacturaParaStats[], hoy: Date): FacturaCobrosResultado {
  let pagadas = 0;
  let noPagadas = 0;
  let parciales = 0;
  let totalFacturado = 0;
  let totalCobrado = 0;
  for (const f of facturas) {
    totalFacturado += f.total ?? 0;
    const e = (f.estadoPago ?? '').toLowerCase();
    if (e === 'pagada') {
      pagadas++;
      totalCobrado += f.total ?? 0;
    } else if (e === 'parcial') {
      parciales++;
      totalCobrado += f.montoCobrado ?? (f.total ?? 0) * 0.5;
    }
    // else: no cobrado — noPagadas no suma a totalCobrado
    if (e !== 'pagada' && e !== 'parcial') noPagadas++;
  }
  const facturaStats: FacturaStats = {
    pagadas,
    noPagadas,
    parciales,
    totalFacturado,
    totalCobrado,
    totalPendiente: totalFacturado - totalCobrado,
  };
  return {
    facturaStats,
    saludCobros: computeSaludCobros(facturas, totalFacturado, totalCobrado, hoy),
  };
}

function computeSaludCobros(
  facturas: readonly FacturaParaStats[],
  totalFacturado: number,
  totalCobrado: number,
  hoy: Date,
): SaludCobros {
  hoy.setHours(0, 0, 0, 0);
  const enSieteDias = new Date(hoy);
  enSieteDias.setDate(hoy.getDate() + 7);

  let vencidas = 0;
  let importeVencido = 0;
  let proximasAVencer = 0;
  let importeProximas = 0;

  for (const f of facturas) {
    const e = (f.estadoPago ?? '').toLowerCase();
    if (e === 'pagada') continue;
    if (!f.fechaVencimiento) continue;
    const venc = new Date(f.fechaVencimiento);
    venc.setHours(0, 0, 0, 0);
    if (venc < hoy) {
      vencidas++;
      importeVencido += f.total ?? 0;
    } else if (venc <= enSieteDias) {
      proximasAVencer++;
      importeProximas += f.total ?? 0;
    }
  }

  const ratioCobro = totalFacturado > 0 ? (totalCobrado / totalFacturado) * 100 : 0;

  return {
    vencidas,
    importeVencido,
    proximasAVencer,
    importeProximas,
    ratioCobro: Math.min(ratioCobro, 100),
  };
}
