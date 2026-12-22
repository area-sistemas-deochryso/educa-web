// #region Types
export type ChartTone = 'success' | 'warn' | 'danger' | 'info' | 'neutral';

export interface ChartDatum {
	label: string;
	value: number;
	tone: ChartTone;
}

export interface ChartShare extends ChartDatum {
	/** Porcentaje 0..100 sobre el total. */
	percent: number;
}

export interface DonutArc extends ChartShare {
	/** Valor para `stroke-dasharray` (circulo con `pathLength="100"`). */
	dasharray: string;
	/** Valor para `stroke-dashoffset`. */
	dashoffset: number;
}

export interface GaugeThresholds {
	/** Valor desde el cual se pasa a "warn". */
	warn: number;
	/** Valor desde el cual se pasa a "danger". */
	danger: number;
}

export type GaugeDirection = 'higher-better' | 'lower-better';

export interface SparklineGeometry {
	line: string;
	area: string;
	last: { x: number; y: number } | null;
}
// #endregion

// #region Helpers
export const TONE_LABEL: Readonly<Record<ChartTone, string>> = {
	success: 'Bien',
	warn: 'Atención',
	danger: 'Crítico',
	info: 'Info',
	neutral: 'Neutro',
};

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));
const round = (value: number, decimals = 2): number => {
	const factor = 10 ** decimals;
	return Math.round(value * factor) / factor;
};
const safe = (value: number): number => (Number.isFinite(value) && value > 0 ? value : 0);

export function totalOf(items: readonly { value: number }[]): number {
	return items.reduce((sum, item) => sum + safe(item.value), 0);
}

export function toPercent(value: number, total: number): number {
	return total > 0 ? round(clamp((safe(value) / total) * 100, 0, 100), 1) : 0;
}

export function withShares(items: readonly ChartDatum[]): ChartShare[] {
	const total = totalOf(items);
	return items.map((item) => ({ ...item, value: safe(item.value), percent: toPercent(item.value, total) }));
}

/** Resumen textual para `aria-label` de un grafico. */
export function describeData(title: string, items: readonly ChartDatum[]): string {
	if (items.length === 0) return `${title}: sin datos.`;
	return `${title}: ${items.map((item) => `${item.label} ${safe(item.value)}`).join(', ')}.`;
}
// #endregion

// #region Donut
/** Arcos de un donut sobre un circulo con `pathLength="100"`; deja un pequeno hueco entre segmentos. */
export function buildDonutArcs(segments: readonly ChartDatum[], gap = 1): DonutArc[] {
	const shares = withShares(segments).filter((share) => share.value > 0);
	const visibleGap = shares.length > 1 ? gap : 0;
	let cumulative = 0;
	return shares.map((share) => {
		const length = Math.max(0, share.percent - visibleGap);
		const arc: DonutArc = {
			...share,
			dasharray: `${round(length)} ${round(100 - length)}`,
			dashoffset: cumulative === 0 ? 0 : round(-cumulative),
		};
		cumulative += share.percent;
		return arc;
	});
}
// #endregion

// #region Gauge
export function gaugeTone(value: number, thresholds: GaugeThresholds, direction: GaugeDirection): ChartTone {
	if (direction === 'higher-better') {
		if (value <= thresholds.danger) return 'danger';
		if (value <= thresholds.warn) return 'warn';
		return 'success';
	}
	if (value >= thresholds.danger) return 'danger';
	if (value >= thresholds.warn) return 'warn';
	return 'success';
}

/** Porcentaje 0..100 del valor dentro de [min, max]. */
export function gaugeRatio(value: number, min: number, max: number): number {
	if (max <= min) return 0;
	return round(clamp(((value - min) / (max - min)) * 100, 0, 100), 1);
}
// #endregion

// #region Sparkline
export function buildSparkline(series: readonly number[], width: number, height: number, padding = 4): SparklineGeometry {
	const values = series.map((value) => (Number.isFinite(value) ? value : 0));
	if (values.length === 0) return { line: '', area: '', last: null };
	const min = Math.min(...values);
	const max = Math.max(...values);
	const span = max - min;
	const innerW = width - padding * 2;
	const innerH = height - padding * 2;
	const points = values.map((value, index) => ({
		x: round(values.length === 1 ? width / 2 : padding + (index / (values.length - 1)) * innerW),
		y: round(span === 0 ? height / 2 : padding + (1 - (value - min) / span) * innerH),
	}));
	const line = points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x} ${point.y}`).join(' ');
	const first = points[0];
	const last = points[points.length - 1];
	const baseline = height - padding;
	const area = `${line} L${last.x} ${baseline} L${first.x} ${baseline} Z`;
	return { line, area, last };
}
// #endregion

// #region Progress / bars
export interface ProgressState {
	/** Porcentaje 0..100 (acotado) para dibujar la barra. */
	percent: number;
	/** Porcentaje real (puede superar 100). */
	rawPercent: number;
	reached: boolean;
}

export function progressState(value: number, goal: number): ProgressState {
	const rawPercent = goal > 0 ? round((safe(value) / goal) * 100, 1) : 0;
	return { percent: clamp(rawPercent, 0, 100), rawPercent, reached: goal > 0 && safe(value) >= goal };
}

export interface BarItem extends ChartDatum {
	/** Longitud relativa 0..100 respecto del maximo. */
	percent: number;
}

export function buildBars(items: readonly ChartDatum[], max?: number): BarItem[] {
	const ceiling = max ?? Math.max(0, ...items.map((item) => safe(item.value)));
	return items.map((item) => ({
		...item,
		value: safe(item.value),
		percent: ceiling > 0 ? round(clamp((safe(item.value) / ceiling) * 100, 0, 100), 1) : 0,
	}));
}
// #endregion
