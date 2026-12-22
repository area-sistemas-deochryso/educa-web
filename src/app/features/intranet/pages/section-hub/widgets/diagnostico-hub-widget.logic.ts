import type { SaturationPattern } from '../../admin/sistema/runtime-health/models/runtime-health.models';
import type { ChartDatum, ChartTone, GaugeThresholds } from './charts';

export type DiagnosticoKpiTone = 'danger' | 'warn' | 'success' | 'neutral';

export interface DiagnosticoKpi {
	id: 'estado' | 'bloqueos' | 'consultas-lentas';
	titulo: string;
	valor: string;
	subtitulo: string;
	tone: DiagnosticoKpiTone;
}

export interface DiagnosticoAtencion {
	id: 'estado' | 'bloqueos' | 'consultas-lentas' | 'espera-larga';
	texto: string;
	ruta: string;
}

/** Datos mínimos que el widget necesita de cada fuente (null = no disponible o sin permiso). */
export interface DiagnosticoRuntime {
	pattern: SaturationPattern;
	threadPool?: { workerThreadsBusy: number; workerThreadsMax: number };
	requests?: { p95Ms: number; countLast5Min?: number };
}

export interface DiagnosticoBlocking {
	waitTimeMs: number;
}

export interface DiagnosticoQuery {
	avgCpuMs: number;
	sqlText?: string;
}

/** CPU promedio (ms) desde la cual una consulta se considera lenta. */
export const SLOW_QUERY_CPU_MS = 1000;
/** Espera (ms) desde la cual un bloqueo se considera prolongado. */
export const LONG_BLOCK_WAIT_MS = 30_000;

export const RUNTIME_ROUTE = '/intranet/admin/sistema/runtime-health';
export const DB_ROUTE = '/intranet/admin/sistema/db-diagnostics';

const PATTERN_TEXT: Record<SaturationPattern, string> = {
	OK: 'Estable',
	STARVATION: 'Threads saturados',
	EXTERNAL_BOTTLENECK: 'Cuello en la BD',
	OVERLOAD: 'Sobrecarga',
	UNKNOWN: 'Sin telemetría',
};

const PATTERN_BY_INDEX: readonly SaturationPattern[] = ['OK', 'STARVATION', 'EXTERNAL_BOTTLENECK', 'OVERLOAD', 'UNKNOWN'];

/** El backend serializa el enum como número (0..4); el tipo del FE lo declara como texto. Acepta ambos. */
export function normalizePattern(raw: unknown): SaturationPattern {
	if (typeof raw === 'number') return PATTERN_BY_INDEX[raw] ?? 'UNKNOWN';
	return typeof raw === 'string' && raw in PATTERN_TEXT ? (raw as SaturationPattern) : 'UNKNOWN';
}

export function countSlowQueries(queries: DiagnosticoQuery[]): number {
	return queries.filter((q) => q.avgCpuMs >= SLOW_QUERY_CPU_MS).length;
}

function pluralize(n: number, one: string, many: string): string {
	return `${n} ${n === 1 ? one : many}`;
}

function estadoTone(pattern: SaturationPattern): DiagnosticoKpiTone {
	if (pattern === 'OK') return 'success';
	if (pattern === 'OVERLOAD') return 'danger';
	if (pattern === 'UNKNOWN') return 'neutral';
	return 'warn';
}

export function mapKpis(
	runtime: DiagnosticoRuntime | null,
	blocking: DiagnosticoBlocking[] | null,
	queries: DiagnosticoQuery[] | null,
): DiagnosticoKpi[] {
	const kpis: DiagnosticoKpi[] = [];
	if (runtime) {
		kpis.push({
			id: 'estado',
			titulo: 'Estado general',
			valor: PATTERN_TEXT[normalizePattern(runtime.pattern)],
			subtitulo: 'salud del runtime',
			tone: estadoTone(normalizePattern(runtime.pattern)),
		});
	}
	if (blocking) {
		kpis.push({
			id: 'bloqueos',
			titulo: 'Bloqueos activos',
			valor: String(blocking.length),
			subtitulo: 'sesiones bloqueadas en la BD',
			tone: blocking.length === 0 ? 'success' : blocking.some((b) => b.waitTimeMs >= LONG_BLOCK_WAIT_MS) ? 'danger' : 'warn',
		});
	}
	if (queries) {
		const slow = countSlowQueries(queries);
		kpis.push({
			id: 'consultas-lentas',
			titulo: 'Consultas lentas',
			valor: String(slow),
			subtitulo: 'entre las más costosas',
			tone: slow === 0 ? 'success' : 'warn',
		});
	}
	return kpis;
}

export function mapAtencion(
	runtime: DiagnosticoRuntime | null,
	blocking: DiagnosticoBlocking[] | null,
	queries: DiagnosticoQuery[] | null,
): DiagnosticoAtencion[] {
	const filas: DiagnosticoAtencion[] = [];
	if (runtime && normalizePattern(runtime.pattern) !== 'OK' && normalizePattern(runtime.pattern) !== 'UNKNOWN') {
		filas.push({ id: 'estado', texto: `Runtime: ${PATTERN_TEXT[normalizePattern(runtime.pattern)].toLowerCase()}`, ruta: RUNTIME_ROUTE });
	}
	if (blocking && blocking.length > 0) {
		filas.push({
			id: 'bloqueos',
			texto: `${pluralize(blocking.length, 'sesión bloqueada', 'sesiones bloqueadas')} en la BD`,
			ruta: DB_ROUTE,
		});
		const largos = blocking.filter((b) => b.waitTimeMs >= LONG_BLOCK_WAIT_MS).length;
		if (largos > 0) {
			filas.push({
				id: 'espera-larga',
				texto: `${pluralize(largos, 'bloqueo lleva', 'bloqueos llevan')} más de ${LONG_BLOCK_WAIT_MS / 1000} s esperando`,
				ruta: DB_ROUTE,
			});
		}
	}
	const slow = queries ? countSlowQueries(queries) : 0;
	if (slow > 0) {
		filas.push({
			id: 'consultas-lentas',
			texto: `${pluralize(slow, 'consulta', 'consultas')} con más de ${SLOW_QUERY_CPU_MS / 1000} s de CPU promedio`,
			ruta: DB_ROUTE,
		});
	}
	return filas;
}

// #region Gráficos

/** Ocupación del ThreadPool (%) desde la cual se pasa a atención / crítico. */
export const THREADPOOL_THRESHOLDS: GaugeThresholds = { warn: 70, danger: 90 };
/** Latencia p95 (ms) desde la cual se pasa a atención / crítico; la escala del medidor llega a LATENCY_MAX_MS. */
export const LATENCY_THRESHOLDS: GaugeThresholds = { warn: 500, danger: 1000 };
export const LATENCY_MAX_MS = 2000;
const QUERY_LABEL_MAX = 30;
const TOP_QUERIES = 5;

export interface DiagnosticoGauge {
	value: number;
	label: string;
	detail: string;
	unit: string;
	max: number;
	thresholds: GaugeThresholds;
}

/** Ocupación del ThreadPool de workers; null si no hay telemetría válida. */
export function threadPoolGauge(runtime: DiagnosticoRuntime | null): DiagnosticoGauge | null {
	const tp = runtime?.threadPool;
	if (!tp || tp.workerThreadsMax <= 0) return null;
	const busy = Math.max(0, tp.workerThreadsBusy);
	return {
		value: Math.round((busy / tp.workerThreadsMax) * 100),
		label: 'ThreadPool ocupado',
		detail: `${busy} de ${tp.workerThreadsMax} hilos`,
		unit: '%',
		max: 100,
		thresholds: THREADPOOL_THRESHOLDS,
	};
}

/** Latencia p95 de requests; null si no hay tráfico reciente o dato. */
export function latencyGauge(runtime: DiagnosticoRuntime | null): DiagnosticoGauge | null {
	const req = runtime?.requests;
	if (!req || req.p95Ms === undefined || req.p95Ms === null) return null;
	if (req.p95Ms <= 0 && !req.countLast5Min) return null;
	return {
		value: Math.round(req.p95Ms),
		label: 'Latencia p95',
		detail: `Atención desde ${LATENCY_THRESHOLDS.warn} ms`,
		unit: ' ms',
		max: LATENCY_MAX_MS,
		thresholds: LATENCY_THRESHOLDS,
	};
}

function queryLabel(sqlText: string | undefined, index: number): string {
	const clean = (sqlText ?? '').replace(/\s+/g, ' ').trim();
	const short = clean.length > QUERY_LABEL_MAX ? `${clean.slice(0, QUERY_LABEL_MAX - 1)}…` : clean;
	return `${index + 1}. ${short || 'Consulta'}`;
}

function queryTone(avgCpuMs: number): ChartTone {
	if (avgCpuMs >= SLOW_QUERY_CPU_MS * 3) return 'danger';
	if (avgCpuMs >= SLOW_QUERY_CPU_MS) return 'warn';
	return 'info';
}

/** Top 5 de consultas por CPU promedio (ms); vacío si no hay consultas. */
export function slowQueryBars(queries: DiagnosticoQuery[] | null): ChartDatum[] {
	if (!queries) return [];
	return [...queries]
		.filter((q) => q.avgCpuMs > 0)
		.sort((a, b) => b.avgCpuMs - a.avgCpuMs)
		.slice(0, TOP_QUERIES)
		.map((q, i) => ({ label: queryLabel(q.sqlText, i), value: Math.round(q.avgCpuMs), tone: queryTone(q.avgCpuMs) }));
}

// #endregion
