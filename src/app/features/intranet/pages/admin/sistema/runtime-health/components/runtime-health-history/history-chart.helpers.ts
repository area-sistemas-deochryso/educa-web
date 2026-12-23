import { HistoryTimeRange, RuntimeHealthHistoryDto } from '../../models/runtime-health.models';

export interface MetricSummary {
	label: string;
	min: string;
	avg: string;
	max: string;
	/** Valor único (p. ej. un total): la plantilla lo muestra en lugar de min / avg / max. */
	single?: string;
}

export interface ChartConfig {
	title: string;
	icon: string;
	canvasRef: string;
	summaries: MetricSummary[];
	note?: string;
}

export interface CorrelationMetric {
	label: string;
	value: string;
	category: string;
}

export interface ChartPoint {
	x: number;
	y: number | null;
}

export const CHART_COLORS = {
	blue: '#3b82f6',
	orange: '#f97316',
	green: '#22c55e',
	yellow: '#eab308',
	red: '#ef4444',
	purple: '#a855f7',
	teal: '#14b8a6',
	pink: '#ec4899',
} as const;

/**
 * Mínimo de requests en la ventana de 5 min para que un percentil sea confiable.
 * Espejo de `MinSampleCountForReliablePercentile` del BE (RuntimeHealthAlertService):
 * por debajo de este volumen el BE tampoco evalúa alertas.
 */
export const MIN_PERCENTILE_SAMPLES = 20;

export function buildDataset(label: string, points: ChartPoint[], color: string, yAxisID = 'y') {
	return {
		label,
		data: points,
		borderColor: color,
		backgroundColor: color + '20',
		borderWidth: 1.5,
		pointRadius: 0,
		tension: 0.3,
		fill: false,
		spanGaps: false,
		yAxisID,
	};
}

/** Marcas de reinicio del proceso (triángulos sin línea) sobre un gráfico de línea. */
export function buildRestartDataset(points: ChartPoint[], yAxisID = 'y') {
	return {
		label: 'Reinicio del proceso',
		data: points,
		borderColor: CHART_COLORS.purple,
		backgroundColor: CHART_COLORS.purple,
		showLine: false,
		pointStyle: 'triangle',
		pointRadius: 6,
		pointHoverRadius: 8,
		yAxisID,
	};
}

export function formatAxisTick(ms: number, range: HistoryTimeRange): string {
	const d = new Date(ms);
	if (range === '24h' || range === '7d') {
		return d.toLocaleString('es-PE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
	}
	return d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
}

// #region Series

/** Un percentil con muy poco tráfico es ruido (y 0 ms no significa "rápido", significa "sin datos"). */
export function hasReliablePercentiles(d: RuntimeHealthHistoryDto): boolean {
	return d.requests.last5MinCount >= MIN_PERCENTILE_SAMPLES;
}

/**
 * Los contadores GC son acumulados desde el arranque del proceso. Graficarlos crudos produce
 * líneas planas que caen a 0 en cada reinicio; lo útil es cuántas colecciones hubo en cada intervalo.
 * Una caída del contador indica reinicio del proceso: ese intervalo vale 0 y se marca aparte.
 */
export function counterDeltas(values: number[]): { deltas: (number | null)[]; restarts: boolean[] } {
	const deltas: (number | null)[] = [];
	const restarts: boolean[] = [];
	values.forEach((v, i) => {
		if (i === 0) {
			deltas.push(null);
			restarts.push(false);
			return;
		}
		const prev = values[i - 1];
		const restarted = v < prev;
		deltas.push(restarted ? 0 : v - prev);
		restarts.push(restarted);
	});
	return { deltas, restarts };
}

export interface ChartSeries {
	threadPool: ChartPoint[][];
	requests: ChartPoint[][];
	gc: ChartPoint[][];
	restartsOnRequests: ChartPoint[];
	restartsOnGc: ChartPoint[];
}

export function chronological(raw: RuntimeHealthHistoryDto[]): RuntimeHealthHistoryDto[] {
	return [...raw].sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
}

/** El BE devuelve el historial más reciente primero; los gráficos necesitan orden cronológico. */
export function buildChartSeries(raw: RuntimeHealthHistoryDto[]): ChartSeries {
	const data = chronological(raw);
	const x = (d: RuntimeHealthHistoryDto) => new Date(d.timestamp).getTime();
	const points = (value: (d: RuntimeHealthHistoryDto) => number | null): ChartPoint[] =>
		data.map(d => ({ x: x(d), y: value(d) }));
	const percentile = (pick: (d: RuntimeHealthHistoryDto) => number) =>
		points(d => (hasReliablePercentiles(d) ? pick(d) : null));

	const gen0 = counterDeltas(data.map(d => d.gc.gen0));
	const gen1 = counterDeltas(data.map(d => d.gc.gen1));
	const gen2 = counterDeltas(data.map(d => d.gc.gen2));
	const restarts = gen0.restarts.map((r, i) => r || gen1.restarts[i] || gen2.restarts[i]);

	const fromDeltas = (deltas: (number | null)[]): ChartPoint[] => data.map((d, i) => ({ x: x(d), y: deltas[i] }));

	return {
		threadPool: [points(d => d.threadPool.workersBusy), points(d => d.threadPool.queueLength)],
		requests: [percentile(d => d.requests.p50Ms), percentile(d => d.requests.p95Ms), percentile(d => d.requests.p99Ms)],
		gc: [points(d => d.gc.heapMb), fromDeltas(gen0.deltas), fromDeltas(gen1.deltas), fromDeltas(gen2.deltas)],
		restartsOnRequests: data.flatMap((d, i) => (restarts[i] ? [{ x: x(d), y: 0 }] : [])),
		restartsOnGc: data.flatMap((d, i) => (restarts[i] ? [{ x: x(d), y: d.gc.heapMb }] : [])),
	};
}

// #endregion

// #region Resúmenes

const EMPTY = '—';

function metricSummary(label: string, values: number[], unit = ''): MetricSummary {
	if (values.length === 0) return { label, min: EMPTY, avg: EMPTY, max: EMPTY };
	const min = Math.min(...values);
	const max = Math.max(...values);
	const avg = values.reduce((a, b) => a + b, 0) / values.length;
	const fmt = (n: number) => n.toFixed(n < 10 ? 1 : 0) + (unit ? ` ${unit}` : '');
	return { label, min: fmt(min), avg: fmt(avg), max: fmt(max) };
}

export function buildCorrelationMetrics(snap: RuntimeHealthHistoryDto): CorrelationMetric[] {
	const fmt = (n: number) => n.toFixed(1);
	return [
		{ category: 'ThreadPool', label: 'Workers busy', value: `${snap.threadPool.workersBusy} / ${snap.threadPool.workersMax}` },
		{ category: 'ThreadPool', label: 'Cola pendiente', value: `${snap.threadPool.queueLength}` },
		{ category: 'ThreadPool', label: 'IO busy', value: `${snap.threadPool.ioBusy} / ${snap.threadPool.ioMax}` },
		{ category: 'Requests', label: 'In-flight', value: `${snap.requests.inFlight}` },
		{ category: 'Requests', label: 'p50', value: `${fmt(snap.requests.p50Ms)} ms` },
		{ category: 'Requests', label: 'p95', value: `${fmt(snap.requests.p95Ms)} ms` },
		{ category: 'Requests', label: 'p99', value: `${fmt(snap.requests.p99Ms)} ms` },
		{ category: 'Requests', label: 'Últimos 5 min', value: `${snap.requests.last5MinCount}` },
		{ category: 'GC', label: 'Heap', value: `${fmt(snap.gc.heapMb)} MB` },
		{ category: 'GC', label: 'Gen0', value: `${snap.gc.gen0}` },
		{ category: 'GC', label: 'Gen1', value: `${snap.gc.gen1}` },
		{ category: 'GC', label: 'Gen2', value: `${snap.gc.gen2}` },
	];
}

export function computeSummaries(raw: RuntimeHealthHistoryDto[]): ChartConfig[] {
	if (raw.length === 0) return [];

	const data = chronological(raw);
	const reliable = data.filter(hasReliablePercentiles);
	const gen2 = counterDeltas(data.map(d => d.gc.gen2));
	const gen2Total = gen2.deltas.reduce<number>((acc, v) => acc + (v ?? 0), 0);
	const restartCount = gen2.restarts.filter(Boolean).length;

	let requestsNote: string | undefined;
	if (reliable.length === 0) {
		requestsNote = 'Tráfico bajo en todo el rango: los percentiles no son confiables (menos de 20 requests en 5 min).';
	} else if (reliable.length < data.length) {
		requestsNote = `Percentiles calculados con ${reliable.length} de ${data.length} muestras que tuvieron tráfico suficiente.`;
	}

	return [
		{
			title: 'ThreadPool',
			icon: 'pi pi-server',
			canvasRef: 'threadPoolChart',
			summaries: [
				metricSummary('Workers busy', data.map(d => d.threadPool.workersBusy)),
				metricSummary('Cola', data.map(d => d.threadPool.queueLength)),
			],
		},
		{
			title: 'Requests',
			icon: 'pi pi-bolt',
			canvasRef: 'requestsChart',
			summaries: [
				metricSummary('p50', reliable.map(d => d.requests.p50Ms), 'ms'),
				metricSummary('p95', reliable.map(d => d.requests.p95Ms), 'ms'),
				metricSummary('p99', reliable.map(d => d.requests.p99Ms), 'ms'),
			],
			note: requestsNote,
		},
		{
			title: 'GC',
			icon: 'pi pi-chart-bar',
			canvasRef: 'gcChart',
			summaries: [
				metricSummary('Heap', data.map(d => d.gc.heapMb), 'MB'),
				{ label: 'Gen2 en el rango', min: '', avg: '', max: '', single: String(gen2Total) },
				{ label: 'Reinicios del proceso', min: '', avg: '', max: '', single: String(restartCount) },
			],
			note: 'Colecciones por intervalo: los contadores del runtime son acumulados desde el arranque.',
		},
	];
}

// #endregion
