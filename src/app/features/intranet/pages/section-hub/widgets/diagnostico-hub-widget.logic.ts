import type { SaturationPattern } from '../../admin/sistema/runtime-health/models/runtime-health.models';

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
}

export interface DiagnosticoBlocking {
	waitTimeMs: number;
}

export interface DiagnosticoQuery {
	avgCpuMs: number;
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
