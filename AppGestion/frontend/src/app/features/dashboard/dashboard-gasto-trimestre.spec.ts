import { describe, expect, it } from 'vitest';
import { computeGastoTrimestreStats, gastoTotal, parseLocalDate } from './dashboard-gasto-trimestre';

describe('parseLocalDate', () => {
  it('se queda con el día anterior a la T y lo interpreta en calendario local', () => {
    const fecha = parseLocalDate('2026-04-02T23:30:00');
    expect(fecha.getFullYear()).toBe(2026);
    expect(fecha.getMonth()).toBe(3);
    expect(fecha.getDate()).toBe(2);
  });
});

describe('gastoTotal', () => {
  it('suma base e IVA y trata el ausente como 0', () => {
    expect(gastoTotal({ baseImponible: 10, cuotaIva: 2.1 })).toBe(12.1);
    expect(gastoTotal({ baseImponible: undefined, cuotaIva: null })).toBe(0);
  });
});

describe('computeGastoTrimestreStats', () => {
  it('suma el trimestre natural, acepta fecha con hora y deja fuera el resto', () => {
    expect(
      computeGastoTrimestreStats(
        [
          { fecha: '2026-05-10', baseImponible: 100, cuotaIva: 21 },
          { fecha: '2026-04-02T23:30:00', baseImponible: 40, cuotaIva: 4 },
          { fecha: '2026-06-30', baseImponible: 10, cuotaIva: 2 },
          { fecha: '2026-03-31', baseImponible: 999, cuotaIva: 99 },
          { fecha: '2026-07-01T08:00:00', baseImponible: 999, cuotaIva: 99 },
          { fecha: '', baseImponible: 50, cuotaIva: 5 },
          { fecha: '2026-05-01', baseImponible: undefined, cuotaIva: undefined },
        ],
        new Date(2026, 4, 15, 12, 0, 0),
      ),
    ).toEqual({
      year: 2026,
      trimestre: 2,
      count: 4,
      totalBase: 150,
      totalIva: 27,
      totalConIva: 177,
    });
  });

  it('en enero el trimestre es el primero y diciembre del año anterior queda fuera', () => {
    expect(
      computeGastoTrimestreStats(
        [
          { fecha: '2026-01-01T23:00:00', baseImponible: 8, cuotaIva: 1 },
          { fecha: '2025-12-31', baseImponible: 100, cuotaIva: 21 },
          { fecha: '2026-03-31', baseImponible: 2, cuotaIva: 0 },
          { fecha: '2026-04-01', baseImponible: 50, cuotaIva: 10 },
        ],
        new Date(2026, 0, 10, 12, 0, 0),
      ),
    ).toEqual({
      year: 2026,
      trimestre: 1,
      count: 2,
      totalBase: 10,
      totalIva: 1,
      totalConIva: 11,
    });
  });
});
