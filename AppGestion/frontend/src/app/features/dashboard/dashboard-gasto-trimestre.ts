export interface GastoTrimestreStats {
  year: number;
  trimestre: number;
  count: number;
  totalBase: number;
  totalIva: number;
  totalConIva: number;
}

export interface GastoParaTrimestre {
  fecha?: string | null;
  baseImponible?: number | null;
  cuotaIva?: number | null;
}

/** Parte por `T` y construye la fecha en calendario local. No valida el formato. */
export function parseLocalDate(isoDate: string): Date {
  const [y, m, d] = isoDate.split('T')[0].split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function gastoTotal(g: { baseImponible?: number | null; cuotaIva?: number | null }): number {
  return (g.baseImponible ?? 0) + (g.cuotaIva ?? 0);
}

export function computeGastoTrimestreStats(gastos: readonly GastoParaTrimestre[], hoy: Date): GastoTrimestreStats {
  const year = hoy.getFullYear();
  const trimestre = Math.floor(hoy.getMonth() / 3) + 1;
  const startMonth = (trimestre - 1) * 3;
  const start = new Date(year, startMonth, 1);
  const end = new Date(year, startMonth + 3, 0);

  let count = 0;
  let totalBase = 0;
  let totalIva = 0;
  for (const g of gastos) {
    if (!g.fecha) continue;
    const d = parseLocalDate(g.fecha);
    if (d < start || d > end) continue;
    count++;
    totalBase += g.baseImponible ?? 0;
    totalIva += g.cuotaIva ?? 0;
  }
  return {
    year,
    trimestre,
    count,
    totalBase,
    totalIva,
    totalConIva: totalBase + totalIva,
  };
}
