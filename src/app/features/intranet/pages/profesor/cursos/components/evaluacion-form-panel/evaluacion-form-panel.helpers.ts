import { parseDateLocal, toLocalIso } from '@core/helpers';
import type {
	CalificacionDto,
	CrearCalificacionDto,
	CursoContenidoSemanaDto,
	EvaluacionPrefill,
	TipoEvaluacion,
} from '@features/intranet/pages/profesor/models';
import { PORCENTAJE_MAXIMO, PORCENTAJE_MINIMO, pesoAPorcentaje, porcentajeAPeso } from '../evaluacion-form-dialog/peso-porcentaje';

export const TITULO_PLACEHOLDER: Record<TipoEvaluacion, string> = {
	Tarea: 'Ej: Práctica de fracciones',
	Examen: 'Ej: Examen parcial de la unidad 1',
	Exposicion: 'Ej: Exposición grupal sobre el ecosistema',
	Participacion: 'Ej: Participación en clase',
	Otro: 'Ej: Nombre de la evaluación',
};

export interface EvaluacionFormData {
	titulo: string;
	tipo: TipoEvaluacion;
	/** Porcentaje entero (1–100); se convierte a la fracción 0–1 del contrato al enviar. `null` = aún no elegido. */
	peso: number | null;
	fechaEvaluacion: Date | null;
	semanaId: number | null;
	tareaId: number | null;
	esGrupal: boolean;
}

export const FORM_VACIO: EvaluacionFormData = {
	titulo: '',
	tipo: 'Examen',
	peso: 20,
	fechaEvaluacion: null,
	semanaId: null,
	tareaId: null,
	esGrupal: false,
};

/** Rango de fechas de una semana; sin fechas derivables el datepicker queda libre. */
export function rangoDeSemana(
	semanas: CursoContenidoSemanaDto[],
	semanaId: number | null,
): { min: Date; max: Date } | null {
	const semana = semanas.find((s) => s.id === semanaId);
	const min = parseDateLocal(semana?.fechaInicio);
	const max = parseDateLocal(semana?.fechaFin);
	return min && max ? { min, max } : null;
}

/** La fecha de la tarea puede caer fuera de su semana; el datepicker la rechazaría, así que se descarta. */
export function fechaDentroDeSemana(
	semanas: CursoContenidoSemanaDto[],
	semanaId: number,
	fecha: string | null,
): Date | null {
	if (!fecha) return null;
	const date = new Date(fecha);
	if (Number.isNaN(date.getTime())) return null;
	const rango = rangoDeSemana(semanas, semanaId);
	return rango && (date < rango.min || date > rango.max) ? null : date;
}

/** Estado inicial del formulario: la evaluación al editar, la tarea al enlazar, vacío al crear. */
export function formInicial(
	edit: CalificacionDto | null,
	prefill: EvaluacionPrefill | null,
	semanas: CursoContenidoSemanaDto[],
): EvaluacionFormData {
	if (edit) {
		return {
			titulo: edit.titulo,
			tipo: edit.tipo,
			peso: pesoAPorcentaje(edit.peso),
			fechaEvaluacion: new Date(edit.fechaEvaluacion),
			semanaId: edit.semanaId,
			tareaId: edit.tareaId,
			esGrupal: edit.esGrupal,
		};
	}
	if (prefill) {
		return {
			titulo: prefill.titulo,
			tipo: 'Tarea',
			peso: null,
			fechaEvaluacion: fechaDentroDeSemana(semanas, prefill.semanaId, prefill.fechaEvaluacion),
			semanaId: prefill.semanaId,
			tareaId: prefill.tareaId,
			esGrupal: prefill.esGrupal,
		};
	}
	return { ...FORM_VACIO };
}

export function formEsValido(data: EvaluacionFormData): boolean {
	return (
		data.titulo.trim().length > 0 &&
		data.peso !== null &&
		data.peso >= PORCENTAJE_MINIMO &&
		data.peso <= PORCENTAJE_MAXIMO &&
		data.fechaEvaluacion !== null &&
		data.semanaId !== null
	);
}

export function formCambio(base: EvaluacionFormData, now: EvaluacionFormData): boolean {
	return (
		now.titulo !== base.titulo ||
		now.tipo !== base.tipo ||
		now.peso !== base.peso ||
		(now.fechaEvaluacion?.getTime() ?? null) !== (base.fechaEvaluacion?.getTime() ?? null) ||
		now.semanaId !== base.semanaId ||
		now.tareaId !== base.tareaId ||
		now.esGrupal !== base.esGrupal
	);
}

/** `null` si el formulario no es válido (el botón ya lo impide). */
export function formADto(data: EvaluacionFormData, contenidoId: number): CrearCalificacionDto | null {
	if (!formEsValido(data) || data.peso === null || data.semanaId === null || data.fechaEvaluacion === null) return null;
	return {
		cursoContenidoId: contenidoId,
		tareaId: data.tareaId,
		semanaId: data.semanaId,
		titulo: data.titulo.trim(),
		peso: porcentajeAPeso(data.peso),
		fechaEvaluacion: toLocalIso(data.fechaEvaluacion),
		tipo: data.tipo,
		esGrupal: data.esGrupal,
	};
}

/**
 * Porcentaje que el profesor aún puede asignar a esta evaluación. Al editar, su propio peso
 * vuelve al cupo (el servidor cuenta el resto). `null` si el cupo no llegó.
 */
export function disponiblePercent(cupoRestante: number | null, pesoActualEditando: number | null): number | null {
	if (cupoRestante === null) return null;
	return pesoAPorcentaje(cupoRestante) + (pesoActualEditando ?? 0);
}
