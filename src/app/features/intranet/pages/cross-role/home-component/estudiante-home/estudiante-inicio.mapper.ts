// #region Imports
import { EDU_ATTENDANCE_STATUS } from '@edu-ui';
import type { EduStatusDescriptor, EduStatusTone } from '@edu-ui';

import type { ResumenAsistencia, TareaPendienteDto } from '@data/models';
import { UMBRAL_GRADO_ASISTENCIA_DIARIA } from '@shared/constants';
import { formatNotaConConfig } from '@intranet-shared/services/calificacion-config';
import {
	buildStudentMonth,
	studentDayKey,
} from '@features/intranet/pages/cross-role/attendance-component/attendance-estudiante/student-month.mapper';
import type {
	EstudianteMisNotasDto,
	HorarioProfesorDto,
} from '@features/intranet/pages/estudiante/models/estudiante.models';
// #endregion

// #region Types
export interface ClaseDeHoy {
	readonly horarioId: number;
	readonly horaInicio: string;
	readonly horaFin: string;
	readonly cursoId: number;
	readonly cursoNombre: string;
	readonly profesor: string | null;
	readonly estado: EduStatusDescriptor;
	readonly enCurso: boolean;
	readonly salaAbierta: boolean;
	/** Avance 0-100 de la clase en curso (reloj del servidor); `null` si no está en curso o no llegó. */
	readonly progreso: number | null;
}

export interface TareaPorEntregar {
	readonly tareaId: number;
	readonly titulo: string;
	readonly cursoId: number | null;
	readonly cursoNombre: string;
	readonly esNueva: boolean;
	/** Dato del servidor; `null` si el servidor desplegado aún no lo envía. */
	readonly esGrupal: boolean | null;
	readonly plazo: string;
	readonly tono: EduStatusTone;
	readonly vencida: boolean;
}

export interface UltimaCalificacion {
	readonly cursoNombre: string;
	readonly titulo: string;
	readonly notaTexto: string;
}

export interface AsistenciaDeHoy {
	/** INV-C11: grado sin asistencia biométrica; no se muestra ninguna cifra. */
	readonly fueraDeAlcance: boolean;
	/** `null` = hoy no tiene fila que mostrar (p. ej. fin de semana). */
	readonly estado: EduStatusDescriptor | null;
	readonly entrada: string | null;
	/** Cifra del servidor (INV-C19); `null` = «Sin registros», nunca 0 %. */
	readonly porcentaje: number | null;
	readonly tardanzas: number;
	readonly faltas: number;
}
// #endregion

// #region Classes of the day
const MOMENTOS: Readonly<Record<string, EduStatusDescriptor>> = {
	en_curso: { label: 'En curso', tone: 'success' },
	proxima: { label: 'Próxima', tone: 'info' },
	terminada: { label: 'Terminada', tone: 'neutral' },
};

/** `true` si el servidor desplegado aún no dice en qué momento está cada clase: no se puede afirmar «sin clases». */
export function faltaMomentoDelServidor(horarios: readonly HorarioProfesorDto[]): boolean {
	return horarios.length > 0 && horarios.every((h) => h.salaAbierta === undefined);
}

/** Qué clases son de hoy y en qué momento están lo decide el servidor; aquí solo se ordenan y etiquetan. */
export function clasesDeHoy(horarios: readonly HorarioProfesorDto[]): ClaseDeHoy[] {
	return horarios
		.flatMap((h) => {
			const estado = h.momentoHoy ? MOMENTOS[h.momentoHoy] : undefined;
			if (!estado) return [];
			return [
				{
					horarioId: h.id,
					horaInicio: h.horaInicio,
					horaFin: h.horaFin,
					cursoId: h.cursoId,
					cursoNombre: h.cursoNombre,
					profesor: h.profesorNombreCompleto,
					estado,
					enCurso: h.momentoHoy === 'en_curso',
					salaAbierta: h.salaAbierta === true,
					progreso: h.momentoHoy === 'en_curso' && typeof h.progresoClase === 'number' ? h.progresoClase : null,
				},
			];
		})
		.sort((a, b) => a.horaInicio.localeCompare(b.horaInicio));
}

/** «Semana N de M» solo si el servidor manda ambos datos; si no, no se inventa. */
export function semanaDelCurso(horarios: readonly HorarioProfesorDto[]): { actual: number; total: number } | null {
	for (const h of horarios) {
		const r = h.contenidoResumen;
		if (r?.semanaActual != null && r.numeroSemanas > 0) return { actual: r.semanaActual, total: r.numeroSemanas };
	}
	return null;
}
// #endregion

// #region Pending tasks
const MS_PER_DAY = 1000 * 60 * 60 * 24;

function dayStart(date: Date): number {
	return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** Si la tarea venció lo dice el servidor (`vencida`); aquí solo se redacta el plazo. */
function plazoDe(
	fechaLimite: string | null | undefined,
	vencida: boolean,
	hoy: Date,
): Pick<TareaPorEntregar, 'plazo' | 'tono' | 'vencida'> {
	const limite = fechaLimite ? new Date(fechaLimite) : null;
	if (!limite || Number.isNaN(limite.getTime())) return { plazo: 'Sin fecha límite', tono: 'neutral', vencida: false };

	const corta = `${String(limite.getDate()).padStart(2, '0')}/${String(limite.getMonth() + 1).padStart(2, '0')}`;
	if (vencida) return { plazo: `Venció el ${corta}`, tono: 'danger', vencida: true };

	const dias = Math.max(0, Math.round((dayStart(limite) - dayStart(hoy)) / MS_PER_DAY));
	if (dias === 0) return { plazo: 'Vence hoy', tono: 'warn', vencida: false };
	if (dias === 1) return { plazo: 'Vence mañana', tono: 'warn', vencida: false };
	return { plazo: `Vence el ${corta}`, tono: 'info', vencida: false };
}

/** Las tareas llegan ordenadas por fecha límite (las sin fecha al final); ese orden se respeta. */
export function porEntregar(tareas: readonly TareaPendienteDto[], hoy: Date): TareaPorEntregar[] {
	return tareas.map((t) => ({
		tareaId: t.tareaId,
		titulo: t.titulo,
		cursoId: t.cursoId ?? null,
		cursoNombre: t.cursoNombre,
		esNueva: t.esNueva,
		esGrupal: t.esGrupal ?? null,
		...plazoDe(t.fechaLimite, t.vencida === true, hoy),
	}));
}
// #endregion

// #region Last grade
/** La evaluación calificada con la fecha más reciente, en la escala de su curso. */
export function ultimaCalificacion(notas: readonly EstudianteMisNotasDto[]): UltimaCalificacion | null {
	const calificadas = notas
		.flatMap((n) =>
			n.evaluaciones.map((e) => ({ ...e, cursoNombre: n.cursoNombre, escala: n.escalaCalificacion ?? null })),
		)
		.filter((e) => e.nota != null)
		.sort((a, b) => b.fechaEvaluacion.localeCompare(a.fechaEvaluacion));

	const ultima = calificadas[0];
	if (!ultima) return null;
	return {
		cursoNombre: ultima.cursoNombre,
		titulo: ultima.titulo,
		notaTexto: formatNotaConConfig(ultima.nota, ultima.escala),
	};
}
// #endregion

// #region Today's attendance
/** `null` si el servidor no entrega la cifra (`resumen`): se trata como error, no como «sin registros». */
export function asistenciaDeHoy(response: ResumenAsistencia, hoy: Date): AsistenciaDeHoy | null {
	const fueraDeAlcance =
		typeof response.graOrden === 'number' && response.graOrden < UMBRAL_GRADO_ASISTENCIA_DIARIA;
	const resumen = response.resumen;
	if (!fueraDeAlcance && !resumen) return null;

	const month = buildStudentMonth({
		detalle: response.detalle ?? [],
		feriados: response.feriados,
		month: hoy.getMonth() + 1,
		year: hoy.getFullYear(),
		today: hoy,
		// * Only today's row is read, and today is never inferred as an absence.
		estadoDiaSinRegistro: () => 'X',
	});
	const detail = month.details.get(studentDayKey(hoy));
	const conEntrada = detail !== undefined && detail.status.label !== EDU_ATTENDANCE_STATUS.unregistered.label;

	return {
		fueraDeAlcance,
		estado: detail?.status ?? null,
		entrada: conEntrada && /\d/.test(detail.entrada) ? detail.entrada : null,
		porcentaje: resumen?.porcentaje ?? null,
		tardanzas: resumen?.tardanzas ?? 0,
		faltas: resumen?.faltas ?? 0,
	};
}
// #endregion
