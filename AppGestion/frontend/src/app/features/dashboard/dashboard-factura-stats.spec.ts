import { describe, expect, it } from 'vitest';
import { computeFacturaStats } from './dashboard-factura-stats';

const HOY = new Date(2026, 4, 15, 12, 0, 0);

describe('computeFacturaStats', () => {
  it('suma el total de la pagada, el monto del parcial y la mitad si el parcial no trae monto', () => {
    const { facturaStats } = computeFacturaStats(
      [
        { estadoPago: 'Pagada', total: 100, montoCobrado: 1 },
        { estadoPago: 'Parcial', total: 80, montoCobrado: 30 },
        { estadoPago: 'Parcial', total: 40 },
        { estadoPago: 'No Pagada', total: 10 },
      ],
      new Date(HOY),
    );

    expect(facturaStats).toEqual({
      pagadas: 1,
      noPagadas: 1,
      parciales: 2,
      totalFacturado: 230,
      totalCobrado: 150,
      totalPendiente: 80,
    });
  });

  it('separa vencidas de los próximos 7 días, ignora la pagada y la que no tiene fecha', () => {
    const { saludCobros } = computeFacturaStats(
      [
        { estadoPago: 'No Pagada', total: 50, fechaVencimiento: '2026-05-14T12:00:00' },
        { estadoPago: 'No Pagada', total: 11, fechaVencimiento: '2026-05-15T12:00:00' },
        { estadoPago: 'No Pagada', total: 7, fechaVencimiento: '2026-05-22T12:00:00' },
        { estadoPago: 'No Pagada', total: 9, fechaVencimiento: '2026-05-23T12:00:00' },
        { estadoPago: 'No Pagada', total: 80 },
        { estadoPago: 'Pagada', total: 100, fechaVencimiento: '2026-05-01T12:00:00' },
      ],
      new Date(HOY),
    );

    expect(saludCobros).toMatchObject({
      vencidas: 1,
      importeVencido: 50,
      proximasAVencer: 2,
      importeProximas: 18,
    });
  });

  it('deja el ratio en 0 si no hay facturado y lo topa en 100 si lo cobrado lo supera', () => {
    expect(computeFacturaStats([{ estadoPago: 'No Pagada', total: 0 }], new Date(HOY)).saludCobros.ratioCobro).toBe(0);
    expect(computeFacturaStats([], new Date(HOY)).saludCobros.ratioCobro).toBe(0);

    const porEncima = computeFacturaStats(
      [{ estadoPago: 'Parcial', total: 100, montoCobrado: 250 }],
      new Date(HOY),
    );
    expect(porEncima.facturaStats.totalCobrado).toBe(250);
    expect(porEncima.facturaStats.totalPendiente).toBe(-150);
    expect(porEncima.saludCobros.ratioCobro).toBe(100);
  });

  it('trata el total ausente como 0', () => {
    const { facturaStats } = computeFacturaStats([{ estadoPago: 'Pagada', total: undefined }], new Date(HOY));
    expect(facturaStats.totalFacturado).toBe(0);
    expect(facturaStats.totalCobrado).toBe(0);
  });
});
