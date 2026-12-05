import { describe, expect, it } from 'vitest';
import { computePresupuestoStats } from './dashboard-presupuesto-stats';

describe('computePresupuestoStats', () => {
  it('cuenta estados con y sin tilde, el desconocido como pendiente y el total ausente como 0', () => {
    expect(
      computePresupuestoStats([
        { estado: 'Pendiente', total: 100 },
        { estado: 'Aceptado', total: 40 },
        { estado: 'En ejecución', total: 10 },
        { estado: 'En ejecucion', total: 15 },
        { estado: 'Rechazado', total: 5 },
        { estado: 'Archivado', total: 7 },
        { estado: 'Pendiente', total: undefined },
        { estado: null, total: null },
      ]),
    ).toEqual({
      pendientes: 4,
      aceptados: 1,
      enEjecucion: 2,
      rechazados: 1,
      totalValor: 177,
    });
  });

  it('devuelve ceros si no hay presupuestos', () => {
    expect(computePresupuestoStats([])).toEqual({
      pendientes: 0,
      aceptados: 0,
      enEjecucion: 0,
      rechazados: 0,
      totalValor: 0,
    });
  });

  it('trata como en ejecución cualquier estado que contenga esa palabra, también en mayúsculas', () => {
    expect(computePresupuestoStats([{ estado: 'EN EJECUCIÓN', total: 3 }])).toEqual({
      pendientes: 0,
      aceptados: 0,
      enEjecucion: 1,
      rechazados: 0,
      totalValor: 3,
    });
  });
});
