/** Cliente ranqueado por número de operaciones (presupuestos + facturas). */
export interface TopCliente {
  clienteId: number;
  clienteNombre: string;
  count: number;
}

export function computeTopClientes(
  presupuestos: readonly { clienteId: number; clienteNombre?: string | null }[],
  facturas: readonly { clienteId: number; clienteNombre?: string | null }[],
): TopCliente[] {
  const byCliente = new Map<number, { nombre: string; count: number }>();
  for (const p of presupuestos) {
    const prev = byCliente.get(p.clienteId);
    const nombre = p.clienteNombre ?? 'Sin nombre';
    if (prev) prev.count++; else byCliente.set(p.clienteId, { nombre, count: 1 });
  }
  for (const f of facturas) {
    const prev = byCliente.get(f.clienteId);
    const nombre = f.clienteNombre ?? 'Sin nombre';
    if (prev) prev.count++; else byCliente.set(f.clienteId, { nombre, count: 1 });
  }
  return Array.from(byCliente.entries())
    .map(([clienteId, { nombre, count }]) => ({ clienteId, clienteNombre: nombre, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
}
