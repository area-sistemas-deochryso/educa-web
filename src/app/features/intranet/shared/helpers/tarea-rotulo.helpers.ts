export type FechaLimiteEstado = 'vencida' | 'pronto' | 'normal';

/** Lo mínimo de una tarea para rotularla: lo comparten el estudiante y la vista previa del profesor. */
export interface TareaRotulable {
	esGrupal: boolean;
	tipo?: string;
}

const MS_POR_DIA = 86_400_000;
const DIAS_URGENTE = 2;

/** "Examen", "Actividad grupal", "Tarea individual"... */
export function tareaEtiqueta(tarea: TareaRotulable): string {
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
