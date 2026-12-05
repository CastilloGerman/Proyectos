import { describe, expect, it } from 'vitest';
import {
  chartHitRectWidth,
  chartHitRectX,
  chartMaxValue,
  chartStepX,
  chartTotal,
  chartWidth,
  chartYearOptions,
  chartYTicks,
  fmtChart,
  formatChartTick,
  ingresosAreaPath,
  ingresosLinePath,
  monthDrillMonthIndex,
  smoothCurvePath,
  ultimoMesBarRect,
} from './dashboard-chart-geometry';

describe('fmtChart y formatChartTick', () => {
  it('redondea a céntimos y escribe 0 si el número no es finito', () => {
    expect(fmtChart(1.234)).toBe('1.23');
    expect(fmtChart(1.235)).toBe('1.24');
    expect(fmtChart(10)).toBe('10');
    expect(fmtChart(Number.NaN)).toBe('0');
    expect(fmtChart(Number.POSITIVE_INFINITY)).toBe('0');
  });

  it('abrevia miles y millones', () => {
    expect(formatChartTick(0)).toBe('0');
    expect(formatChartTick(999)).toBe('999');
    expect(formatChartTick(1000)).toBe('1k');
    expect(formatChartTick(1500)).toBe('2k');
    expect(formatChartTick(1_000_000)).toBe('1.0M');
    expect(formatChartTick(2_500_000)).toBe('2.5M');
  });
});

describe('smoothCurvePath', () => {
  it('dibuja nada, un punto o una recta', () => {
    expect(smoothCurvePath([])).toBe('');
    expect(smoothCurvePath([{ x: 1.5, y: 2.25 }])).toBe('M 1.5,2.25');
    expect(smoothCurvePath([{ x: 0, y: 10 }, { x: 10, y: 0 }])).toBe('M 0,10 L 10,0');
  });

  it('a partir de tres puntos usa una curva que pasa por el primero y el último', () => {
    const path = smoothCurvePath([
      { x: 0, y: 0 },
      { x: 10, y: 10 },
      { x: 20, y: 0 },
    ]);
    expect(path.startsWith('M 0,0')).toBe(true);
    expect(path).toContain(' C ');
    expect(path.endsWith('20,0')).toBe(true);
  });
});

describe('escala del gráfico', () => {
  it('con 0 o 1 punto el paso es el ancho entero y en último mes es 0', () => {
    expect(chartWidth()).toBe(508);
    expect(chartStepX(0, 'anio')).toBe(508);
    expect(chartStepX(1, 'anio')).toBe(508);
    expect(chartStepX(2, 'anio')).toBe(508);
    expect(chartStepX(12, 'ultimoMes')).toBe(0);
  });

  it('el máximo vacío o no positivo vale 1 para no dividir por cero', () => {
    expect(chartMaxValue([])).toBe(1);
    expect(chartMaxValue([0, 0])).toBe(1);
    expect(chartMaxValue([-4])).toBe(1);
    expect(chartMaxValue([10, 40])).toBe(40);
    expect(chartTotal([10, 40])).toBe(50);
  });

  it('marca cinco ticks y el de arriba queda en y=20', () => {
    const ticks = chartYTicks([1000]);
    expect(ticks).toHaveLength(5);
    expect(ticks[0]).toMatchObject({ value: 0, y: 180, label: '0' });
    expect(ticks[4]).toMatchObject({ value: 1000, y: 20, label: '1k' });
  });

  it('el rectángulo del último mes solo existe con un único valor', () => {
    expect(ultimoMesBarRect('anio', [10])).toBeNull();
    expect(ultimoMesBarRect('ultimoMes', [])).toBeNull();
    expect(ultimoMesBarRect('ultimoMes', [10, 20])).toBeNull();
    expect(ultimoMesBarRect('ultimoMes', [80])).toMatchObject({ width: 140, height: 160 });
  });

  it('el área de clic del último mes no se sale de 578', () => {
    const width = chartHitRectWidth(12, 'anio');
    const x = chartHitRectX(11, 12, 'anio');
    expect(chartHitRectWidth(0, 'anio')).toBe(508);
    expect(chartHitRectWidth(1, 'anio')).toBe(508);
    expect(x).toBeGreaterThanOrEqual(70);
    expect(x + width).toBeCloseTo(578, 5);
  });

  it('ofrece seis años alrededor del actual y localiza el mes del detalle', () => {
    expect(chartYearOptions(new Date(2026, 4, 15))).toEqual([2022, 2023, 2024, 2025, 2026, 2027]);
    expect(monthDrillMonthIndex(undefined, ['2026-01'])).toBeNull();
    expect(monthDrillMonthIndex('2026-03', ['2026-01', '2026-03'])).toBe(1);
    expect(monthDrillMonthIndex('2026-06', ['2026-01'])).toBeNull();
  });

  it('la curva anual está vacía en modo último mes y el área cierra en la base', () => {
    expect(ingresosLinePath('ultimoMes', [10])).toBe('');
    expect(ingresosAreaPath('anio', [])).toBe('');
    expect(ingresosAreaPath('anio', [0, 10])).toContain(' Z');
    expect(ingresosLinePath('anio', [0])).toMatch(/^M /);
  });
});
