export interface PresupuestoStats {
  pendientes: number;
  aceptados: number;
  enEjecucion: number;
  rechazados: number;
  totalValor: number;
}

export function computePresupuestoStats(
  presupuestos: readonly { estado?: string | null; total?: number | null }[],
): PresupuestoStats {
  let pendientes = 0;
  let aceptados = 0;
  let enEjecucion = 0;
  let rechazados = 0;
  let totalValor = 0;
  for (const p of presupuestos) {
    totalValor += p.total ?? 0;
    const raw = (p.estado ?? '').toLowerCase();
    const e = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (e === 'pendiente') pendientes++;
    else if (e === 'aceptado') aceptados++;
    else if (e === 'rechazado') rechazados++;
    else if (e.includes('ejecucion')) enEjecucion++;
    else pendientes++;
  }
  return { pendientes, aceptados, enEjecucion, rechazados, totalValor };
}
