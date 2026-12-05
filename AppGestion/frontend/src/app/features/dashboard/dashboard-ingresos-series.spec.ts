import { describe, expect, it } from 'vitest';
import {
  computeIngresosChartData,
  computeUltimoMesNatural,
  countFacturasInMonth,
} from './dashboard-ingresos-series';

const etiqueta = (month: number) => ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][month] ?? '';

const facturas = [
  { fechaCreacion: '2026-01-10T12:00:00', total: 10 },
  { fechaCreacion: '2026-01-20T12:00:00', total: 5 },
  { fechaCreacion: '2026-04-02T12:00:00', total: 20 },
  { fechaCreacion: '2026-04-02T12:00:00', total: undefined },
  { fechaCreacion: '2025-06-15T12:00:00', total: 7 },
];

describe('computeIngresosChartData', () => {
  it('en modo año devuelve 12 puntos, con ceros y el total ausente como 0', () => {
    const serie = computeIngresosChartData(facturas, 'anio', 2026, new Date(2026, 4, 15), etiqueta);
    expect(serie).toHaveLength(12);
    expect(serie.map((punto) => punto.value)).toEqual([15, 0, 0, 20, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(serie.map((punto) => punto.key)).toEqual([
      '2026-01',
      '2026-02',
      '2026-03',
      '2026-04',
      '2026-05',
      '2026-06',
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
    ]);
    expect(serie[0].name).toBe('ene');
    expect(serie[3].name).toBe('abr');
  });

  it('sin facturas el año sigue teniendo 12 ceros', () => {
    const serie = computeIngresosChartData([], 'anio', 2024, new Date(2026, 0, 2), etiqueta);
    expect(serie.map((punto) => punto.value)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(serie[0].key).toBe('2024-01');
  });

  it('el último mes es el mes natural anterior y en enero cruza al diciembre previo', () => {
    expect(computeUltimoMesNatural(facturas, new Date(2026, 4, 15), etiqueta)).toEqual([
      { name: 'abr 2026', value: 20, key: '2026-04' },
    ]);
    expect(
      computeIngresosChartData(
        [{ fechaCreacion: '2025-12-20T12:00:00', total: 9 }, { fechaCreacion: '2026-01-02T12:00:00', total: 4 }],
        'ultimoMes',
        2026,
        new Date(2026, 0, 10),
        etiqueta,
      ),
    ).toEqual([{ name: 'dic 2025', value: 9, key: '2025-12' }]);
  });
});

describe('countFacturasInMonth', () => {
  it('cuenta por fecha de creación y no por importe', () => {
    expect(countFacturasInMonth(facturas, 2026, 0)).toBe(2);
    expect(countFacturasInMonth(facturas, 2026, 3)).toBe(2);
    expect(countFacturasInMonth(facturas, 2026, 1)).toBe(0);
    expect(countFacturasInMonth(facturas, 2025, 5)).toBe(1);
  });
});
