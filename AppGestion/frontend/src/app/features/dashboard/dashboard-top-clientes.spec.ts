import { describe, expect, it } from 'vitest';
import { computeTopClientes } from './dashboard-top-clientes';

describe('computeTopClientes', () => {
  it('suma presupuestos y facturas del mismo cliente, usa Sin nombre y se queda con 5', () => {
    const presupuestos = [
      ...Array.from({ length: 4 }, () => ({ clienteId: 1, clienteNombre: 'Ana' })),
      ...Array.from({ length: 3 }, () => ({ clienteId: 2, clienteNombre: 'Bea' })),
      ...Array.from({ length: 3 }, () => ({ clienteId: 4, clienteNombre: 'Dani' })),
      { clienteId: 6, clienteNombre: 'Fran' },
    ];
    const facturas = [
      ...Array.from({ length: 2 }, () => ({ clienteId: 1, clienteNombre: 'Ana' })),
      ...Array.from({ length: 2 }, () => ({ clienteId: 2, clienteNombre: 'Bea' })),
      ...Array.from({ length: 4 }, () => ({ clienteId: 3, clienteNombre: undefined })),
      ...Array.from({ length: 2 }, () => ({ clienteId: 5, clienteNombre: null })),
    ];

    expect(computeTopClientes(presupuestos, facturas)).toEqual([
      { clienteId: 1, clienteNombre: 'Ana', count: 6 },
      { clienteId: 2, clienteNombre: 'Bea', count: 5 },
      { clienteId: 3, clienteNombre: 'Sin nombre', count: 4 },
      { clienteId: 4, clienteNombre: 'Dani', count: 3 },
      { clienteId: 5, clienteNombre: 'Sin nombre', count: 2 },
    ]);
  });

  it('conserva el primer nombre y no sustituye una cadena vacía por Sin nombre', () => {
    expect(
      computeTopClientes(
        [{ clienteId: 1, clienteNombre: 'Ana' }],
        [{ clienteId: 1, clienteNombre: undefined }],
      ),
    ).toEqual([{ clienteId: 1, clienteNombre: 'Ana', count: 2 }]);

    expect(computeTopClientes([{ clienteId: 8, clienteNombre: '' }], [])).toEqual([
      { clienteId: 8, clienteNombre: '', count: 1 },
    ]);
  });

  it('devuelve una lista vacía si no hay operaciones', () => {
    expect(computeTopClientes([], [])).toEqual([]);
  });
});
