export type ChartIngresosMode = 'ultimoMes' | 'anio';

export interface ChartPoint {
  x: number;
  y: number;
}

export interface ChartTick {
  value: number;
  y: number;
  label: string;
}

export interface BarRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Origen X del gráfico (espacio para eje Y y etiquetas). */
const CHART_PAD_LEFT = 70;
const CHART_PAD_RIGHT = 42;
const CHART_TOP_Y = 20;
const CHART_BOTTOM_Y = 180;

/** Ancho útil para el área (viewBox 620). */
export function chartWidth(): number {
  return 620 - CHART_PAD_LEFT - CHART_PAD_RIGHT;
}

export function chartStepX(pointCount: number, mode: ChartIngresosMode): number {
  if (mode === 'ultimoMes') {
    return 0;
  }
  return pointCount <= 1 ? chartWidth() : chartWidth() / (pointCount - 1);
}

export function chartTotal(values: readonly number[]): number {
  return values.reduce((s, d) => s + d, 0);
}

export function chartYearOptions(hoy: Date): number[] {
  const y = hoy.getFullYear();
  return [y - 4, y - 3, y - 2, y - 1, y, y + 1];
}

export function monthDrillMonthIndex(key: string | undefined, keys: readonly (string | undefined)[]): number | null {
  if (!key) return null;
  const idx = keys.findIndex((item) => item === key);
  return idx >= 0 ? idx : null;
}

export function chartMaxValue(values: readonly number[]): number {
  const m = values.length === 0 ? 0 : Math.max(...values);
  return m <= 0 ? 1 : m;
}

export function formatChartTick(value: number): string {
  if (value >= 1000000) return (value / 1000000).toFixed(1) + 'M';
  if (value >= 1000) return (value / 1000).toFixed(0) + 'k';
  return value.toFixed(0);
}

export function chartYTicks(values: readonly number[]): ChartTick[] {
  const maxVal = chartMaxValue(values);
  const rangeY = CHART_BOTTOM_Y - CHART_TOP_Y;
  const steps = 4;
  const ticks: ChartTick[] = [];
  for (let i = 0; i <= steps; i++) {
    const value = (maxVal * i) / steps;
    const y = CHART_BOTTOM_Y - (value / maxVal) * rangeY;
    const label = formatChartTick(value);
    ticks.push({ value, y, label });
  }
  return ticks;
}

export function ultimoMesBarRect(mode: ChartIngresosMode, values: readonly number[]): BarRect | null {
  if (mode !== 'ultimoMes' || values.length !== 1) return null;
  const value = values[0];
  const maxVal = chartMaxValue(values);
  const rangeY = CHART_BOTTOM_Y - CHART_TOP_Y;
  const h = (value / maxVal) * rangeY;
  const barW = 140;
  const cx = CHART_PAD_LEFT + chartWidth() / 2;
  return {
    x: cx - barW / 2,
    y: CHART_BOTTOM_Y - h,
    width: barW,
    height: h,
  };
}

export function ingresosChartPoints(mode: ChartIngresosMode, values: readonly number[]): ChartPoint[] {
  if (mode !== 'anio') return [];
  if (values.length === 0) return [];
  const maxVal = chartMaxValue(values);
  const rangeY = CHART_BOTTOM_Y - CHART_TOP_Y;
  const stepX = chartStepX(values.length, mode);
  return values.map((value, i) => ({
    x: CHART_PAD_LEFT + i * stepX,
    y: CHART_BOTTOM_Y - (value / maxVal) * rangeY,
  }));
}

export function fmtChart(n: number): string {
  if (!Number.isFinite(n)) return '0';
  return (Math.round(n * 100) / 100).toString();
}

/**
 * Curva monótona cúbica (Fritsch–Carlson): pasa por cada mes y redondea
 * los cambios de pendiente sin inventar picos por encima o por debajo de los datos.
 */
export function smoothCurvePath(points: readonly ChartPoint[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${fmtChart(points[0].x)},${fmtChart(points[0].y)}`;
  if (points.length === 2) {
    return `M ${fmtChart(points[0].x)},${fmtChart(points[0].y)} L ${fmtChart(points[1].x)},${fmtChart(points[1].y)}`;
  }

  const n = points.length;
  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dxi = points[i + 1].x - points[i].x;
    dx.push(dxi);
    slope.push(dxi === 0 ? 0 : (points[i + 1].y - points[i].y) / dxi);
  }

  const tangent = new Array<number>(n);
  tangent[0] = slope[0];
  tangent[n - 1] = slope[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (slope[i - 1] * slope[i] <= 0) {
      tangent[i] = 0;
    } else {
      tangent[i] = (slope[i - 1] + slope[i]) / 2;
    }
  }

  for (let i = 0; i < n - 1; i++) {
    if (slope[i] === 0) {
      tangent[i] = 0;
      tangent[i + 1] = 0;
      continue;
    }
    const a = tangent[i] / slope[i];
    const b = tangent[i + 1] / slope[i];
    const h = Math.hypot(a, b);
    if (h > 3) {
      const scale = 3 / h;
      tangent[i] = scale * a * slope[i];
      tangent[i + 1] = scale * b * slope[i];
    }
  }

  let d = `M ${fmtChart(points[0].x)},${fmtChart(points[0].y)}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const handle = dx[i] / 3;
    const cp1x = p0.x + handle;
    const cp1y = p0.y + tangent[i] * handle;
    const cp2x = p1.x - handle;
    const cp2y = p1.y - tangent[i + 1] * handle;
    d += ` C ${fmtChart(cp1x)},${fmtChart(cp1y)} ${fmtChart(cp2x)},${fmtChart(cp2y)} ${fmtChart(p1.x)},${fmtChart(p1.y)}`;
  }
  return d;
}

export function ingresosLinePath(mode: ChartIngresosMode, values: readonly number[]): string {
  return smoothCurvePath(ingresosChartPoints(mode, values));
}

export function ingresosAreaPath(mode: ChartIngresosMode, values: readonly number[]): string {
  const points = ingresosChartPoints(mode, values);
  const line = smoothCurvePath(points);
  if (!line || points.length === 0) return '';
  const last = points[points.length - 1];
  const first = points[0];
  return `${line} L ${fmtChart(last.x)},${CHART_BOTTOM_Y} L ${fmtChart(first.x)},${CHART_BOTTOM_Y} Z`;
}

export function chartLabelX(i: number, mode: ChartIngresosMode, pointCount: number): number {
  if (mode === 'ultimoMes') {
    return CHART_PAD_LEFT + chartWidth() / 2;
  }
  return CHART_PAD_LEFT + i * chartStepX(pointCount, mode);
}

export function chartHitRectWidth(pointCount: number, mode: ChartIngresosMode): number {
  if (pointCount <= 1) return chartWidth();
  return Math.min(chartWidth() / pointCount, chartStepX(pointCount, mode) * 1.15);
}

export function chartHitRectX(i: number, pointCount: number, mode: ChartIngresosMode): number {
  const w = chartHitRectWidth(pointCount, mode);
  const cx = CHART_PAD_LEFT + i * chartStepX(pointCount, mode);
  let left = Math.max(CHART_PAD_LEFT, cx - w / 2);
  const maxRight = 620 - CHART_PAD_RIGHT;
  if (left + w > maxRight) {
    left = maxRight - w;
  }
  return left;
}
