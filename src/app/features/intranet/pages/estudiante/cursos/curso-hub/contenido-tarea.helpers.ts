import type { CursoContenidoTareaDto } from '@features/intranet/pages/estudiante/models';
import type { EduTaskStatusKey } from '@edu-ui';

export type FechaLimiteEstado = 'vencida' | 'pronto' | 'normal';

const MS_POR_DIA = 86_400_000;
const DIAS_URGENTE = 2;

/** "Examen", "Actividad grupal", "Tarea individual"... */
export function tareaEtiqueta(tarea: CursoContenidoTareaDto): string {
	if (tarea.tipo === 'EXAMEN') return 'Examen';
	const base = tarea.tipo === 'ACTIVIDAD' ? 'Actividad' : 'Tarea';
	return `${base} ${tarea.esGrupal ? 'grupal' : 'individual'}`;
}

/** Urgencia de una fecha límite: vencida, vence en 2 días o menos, o sin apuro. */
export function fechaLimiteEstado(fecha: string | null): FechaLimiteEstado {
	if (!fecha) return 'normal';
	const diff = new Date(fecha).getTime() - Date.now();
	if (diff < 0) return 'vencida';
	return diff <= DIAS_URGENTE * MS_POR_DIA ? 'pronto' : 'normal';
}

/** Próxima fecha límite aún no vencida entre las tareas, o `null`. */
export function proximaFechaLimite(tareas: readonly CursoContenidoTareaDto[]): string | null {
	const ahora = Date.now();
	const futuras = tareas
		.map((t) => t.fechaLimite)
		.filter((f): f is string => !!f && new Date(f).getTime() >= ahora)
		.sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
	return futuras[0] ?? null;
}

export function contarExamenes(tareas: readonly CursoContenidoTareaDto[]): number {
	return tareas.filter((t) => t.tipo === 'EXAMEN').length;
}

/** Lo que el estudiante tiene en una tarea, ya reducido a lo que decide su estado. */
export interface EntradaEstadoTarea {
	/** Archivos propios de «Mi entrega»; `undefined` mientras no cargan. */
	entregas: readonly { publicado: boolean }[] | undefined;
	/** Evaluación enlazada a la tarea (`CalificacionDto.tareaId`), si el servidor la entregó. */
	evaluacion: { nota: number | null; vencida?: boolean } | null;
	fechaLimite: string | null;
	/** Hoy como `YYYY-MM-DD`. Solo rotula; nunca habilita ni bloquea una acción. */
	hoyIso: string;
}

/**
 * El contrato no trae el estado de entrega: se deriva. Calificada manda sobre lo demás; un borrador
 * no cuenta como entrega porque el profesor no lo ve. `null` = aún no se sabe (evita un «Pendiente»
 * fugaz a quien ya entregó).
 */
export function derivarEstadoTarea(entrada: EntradaEstadoTarea): EduTaskStatusKey | null {
	const { entregas, evaluacion, fechaLimite, hoyIso } = entrada;
	if (evaluacion && evaluacion.nota !== null) return 'graded';
	if (!entregas) return null;
	if (entregas.some((a) => a.publicado)) return 'submitted';
	if (entregas.length > 0) return 'draft';
	const vencida = evaluacion?.vencida === true || (!!fechaLimite && fechaLimite.slice(0, 10) < hoyIso);
	return vencida ? 'overdue' : 'pending';
}

/** Hoy (hora local del navegador) como `YYYY-MM-DD`; solo rotula, ver `EntradaEstadoTarea.hoyIso`. */
export function hoyIso(): string {
	return new Date().toLocaleDateString('en-CA');
}
