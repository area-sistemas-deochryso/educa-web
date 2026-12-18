import type { CursoContenidoSemanaDto } from '@features/intranet/pages/profesor/models';

export type SemanaFiltro = 'all' | 'study' | 'deliver';
export type SemanaEstado = 'actual' | 'pasada' | 'proxima';
export type FechaLimiteEstado = 'vencida' | 'pronto' | 'normal';

export interface SemanaResumen {
	individuales: number;
	grupales: number;
	examenes: number;
	/** Próxima fecha límite aún no vencida (ISO) o `null`. */
	proximaFecha: string | null;
	estado: SemanaEstado;
}

/** Contadores, próxima fecha y estado (respecto de la semana vigente) de cada semana, por id. */
export function buildResumenes(
	semanas: readonly CursoContenidoSemanaDto[],
	vigente: number | null,
	ahora = Date.now(),
): Map<number, SemanaResumen> {
	const map = new Map<number, SemanaResumen>();
	for (const s of semanas) {
		const examenes = s.tareas.filter((t) => t.tipo === 'EXAMEN').length;
		const trabajos = s.tareas.filter((t) => t.tipo !== 'EXAMEN');
		const grupales = trabajos.filter((t) => t.esGrupal).length;
		const proxima =
			s.tareas
				.map((t) => t.fechaLimite)
				.filter((f): f is string => !!f && new Date(f).getTime() >= ahora)
				.sort((a, b) => new Date(a).getTime() - new Date(b).getTime())[0] ?? null;
		const estado: SemanaEstado =
			vigente === null ? 'proxima' : s.numeroSemana === vigente ? 'actual' : s.numeroSemana < vigente ? 'pasada' : 'proxima';
		map.set(s.id, { individuales: trabajos.length - grupales, grupales, examenes, proximaFecha: proxima, estado });
	}
	return map;
}

/**
 * Lo que ve un estudiante real: sin borradores (semanas, archivos, tareas y archivos de tarea).
 * `publicado` ausente se trata como publicado. No muta la entrada.
 */
export function proyectarVistaEstudiante(semanas: readonly CursoContenidoSemanaDto[]): CursoContenidoSemanaDto[] {
	return semanas
		.filter((s) => s.publicado !== false)
		.map((s) => ({
			...s,
			archivos: s.archivos.filter((a) => a.publicado !== false),
			tareas: s.tareas
				.filter((t) => t.publicado !== false)
				.map((t) => ({ ...t, archivos: t.archivos.filter((a) => a.publicado !== false) })),
		}));
}

/** Busca por «Semana N», título, nombre de archivo, título de tarea o fecha límite (`es-PE`). */
export function filtrarSemanas(semanas: readonly CursoContenidoSemanaDto[], consulta: string): readonly CursoContenidoSemanaDto[] {
	const query = consulta.toLowerCase().trim();
	if (!query) return semanas;
	return semanas.filter(
		(s) =>
			`Semana ${s.numeroSemana}`.toLowerCase().includes(query) ||
			!!s.titulo?.toLowerCase().includes(query) ||
			s.archivos.some((a) => a.nombreArchivo.toLowerCase().includes(query)) ||
			s.tareas.some(
				(t) =>
					t.titulo.toLowerCase().includes(query) ||
					(!!t.fechaLimite && new Date(t.fechaLimite).toLocaleDateString('es-PE').includes(query)),
			),
	);
}

/** Porcentaje de entregas (0-100) con el conteo del servidor; `null` si no lo envió. No se recalcula otra cifra. */
export function entregasPorcentaje(esperadas: number | null | undefined, recibidas: number | null | undefined): number | null {
	if (!esperadas || recibidas == null) return null;
	return Math.min(100, Math.round((recibidas / esperadas) * 100));
}
