import { HORAS_DIA, type HorarioFormData } from '../models/horario.interface';
import { validateTimeRange } from '@shared/models';

const PRIMERA_HORA_VISIBLE = HORAS_DIA[0];
const ULTIMA_HORA_VISIBLE = HORAS_DIA[HORAS_DIA.length - 1];

/** Duración máxima de un bloque horario, en minutos (4 horas). */
const MAX_DURACION_MINUTOS = 240;

function toMinutes(hora: string): number {
	const [h, m] = hora.split(':').map(Number);
	return h * 60 + m;
}

function toHora(minutos: number): string {
	const acotado = Math.min(Math.max(minutos, 0), 23 * 60 + 59);
	return `${String(Math.floor(acotado / 60)).padStart(2, '0')}:${String(acotado % 60).padStart(2, '0')}`;
}

/** Hora `HH:mm` desplazada `minutos` hacia adelante (acotada al mismo día). */
export function addMinutes(hora: string, minutos: number): string {
	return toHora(toMinutes(hora) + minutos);
}

/** Minutos entre dos horas `HH:mm`; `null` si falta alguna o el rango no es positivo. */
export function durationMinutes(horaInicio: string, horaFin: string): number | null {
	if (!horaInicio || !horaFin) return null;
	const duracion = toMinutes(horaFin) - toMinutes(horaInicio);
	return duracion > 0 ? duracion : null;
}

/** Lo mínimo de un horario existente que hace falta para proponer el siguiente bloque. */
export interface HorarioSlotRef {
	salonId: number;
	diaSemana: number;
	horaFin: string;
	estado: boolean;
}

/**
 * Propone el rango de un bloque nuevo (C6): empieza donde termina el último bloque activo
 * del salón ese día (o a la primera hora del día si no tiene ninguno) y dura `duracionMin`.
 * `null` si faltan salón o día, o si el bloque propuesto pasaría del rango visible.
 */
export function suggestNextSlot(
	horarios: readonly HorarioSlotRef[],
	salonId: number | null,
	diaSemana: number | null,
	duracionMin: number,
): { horaInicio: string; horaFin: string } | null {
	if (salonId === null || diaSemana === null) return null;

	const fines = horarios
		.filter((h) => h.estado && h.salonId === salonId && h.diaSemana === diaSemana)
		.map((h) => h.horaFin);
	const horaInicio = fines.reduce((max, fin) => (fin > max ? fin : max), PRIMERA_HORA_VISIBLE);
	const horaFin = addMinutes(horaInicio, duracionMin);

	return horaFin <= ULTIMA_HORA_VISIBLE ? { horaInicio, horaFin } : null;
}

/**
 * La grilla semanal solo renderiza filas para HORAS_DIA (07:00–17:00), ubicando cada
 * bloque por la hora de HoraInicio. Un horario que empieza o termina fuera de ese rango
 * se guarda pero desaparece de la grilla sin ningún aviso — este chequeo evita ese estado
 * inválido. También limita la duración de un bloque a MAX_DURACION_MINUTOS.
 */
export function validateRangoYDuracion(horaInicio: string, horaFin: string): string | null {
	if (horaInicio < PRIMERA_HORA_VISIBLE || horaInicio > ULTIMA_HORA_VISIBLE) {
		return `La hora de inicio debe estar entre ${PRIMERA_HORA_VISIBLE} y ${ULTIMA_HORA_VISIBLE}`;
	}
	if (horaFin < PRIMERA_HORA_VISIBLE || horaFin > ULTIMA_HORA_VISIBLE) {
		return `La hora de fin debe estar entre ${PRIMERA_HORA_VISIBLE} y ${ULTIMA_HORA_VISIBLE}`;
	}
	if (toMinutes(horaFin) - toMinutes(horaInicio) > MAX_DURACION_MINUTOS) {
		return `El horario no puede durar más de ${MAX_DURACION_MINUTOS / 60} horas`;
	}
	return null;
}

/**
 * Valida el formulario del wizard de horarios según el paso actual.
 *
 * Paso 0 (Datos básicos): día, horas, salón y curso obligatorios.
 * Paso 1 (Profesor): opcional.
 * Paso 2 (Estudiantes): opcional.
 */
export function validateHorarioForm(formData: HorarioFormData, wizardStep: number): boolean {
	if (wizardStep === 0) {
		return (
			formData.diaSemana !== null &&
			formData.salonId !== null &&
			formData.cursoId !== null &&
			validateTimeRange(formData.horaInicio, formData.horaFin) === null &&
			validateRangoYDuracion(formData.horaInicio, formData.horaFin) === null
		);
	}

	// Pasos 1 y 2 son opcionales
	return wizardStep === 1 || wizardStep === 2;
}

/**
 * Valida la hora de inicio contra la hora de fin y contra el rango visible en la grilla.
 * Delega al invariante centralizado en TimeRange.
 */
export function validateHoraInicio(horaInicio: string, horaFin: string): string | null {
	const error = validateTimeRange(horaInicio, horaFin);
	if (error) {
		return error.field === 'horaInicio' || error.field === 'range' ? error.message : null;
	}
	return validateRangoYDuracion(horaInicio, horaFin);
}

/**
 * Valida la hora de fin contra la hora de inicio.
 * Delega al invariante centralizado en TimeRange.
 */
export function validateHoraFin(horaFin: string, horaInicio: string): string | null {
	const error = validateTimeRange(horaInicio, horaFin);
	if (error) {
		return error.field === 'horaFin' || error.field === 'range' ? error.message : null;
	}
	return validateRangoYDuracion(horaInicio, horaFin);
}
