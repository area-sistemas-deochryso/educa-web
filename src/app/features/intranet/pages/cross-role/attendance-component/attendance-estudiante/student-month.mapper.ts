// #region Imports
import { EDU_ATTENDANCE_STATUS } from '@edu-ui';
import type { EduCalendarDay, EduStatusDescriptor } from '@edu-ui';

import type { AsistenciaDetalle } from '@data/models';
// #endregion

// #region Types
/** Detalle de un día para el panel «Detalle del día». Solo texto ya decidido: no calcula nada. */
export interface StudentDayDetail {
	readonly title: string;
	readonly status: EduStatusDescriptor;
	readonly entrada: string;
	readonly salida: string;
	readonly note: string;
	readonly observacion: string | null;
}

export interface StudentMonth {
	readonly days: readonly EduCalendarDay[];
	readonly details: ReadonlyMap<string, StudentDayDetail>;
	/** `true` si el mes trae una marcación en fin de semana (INV-C14): el calendario muestra el sábado. */
	readonly hasWeekendRecord: boolean;
}

export interface StudentMonthInput {
	readonly detalle: readonly AsistenciaDetalle[];
	/** `undefined` = el servidor no envió la lista: sin ella no se puede distinguir un feriado de una falta. */
	readonly feriados: readonly string[] | undefined;
	/** 1-12. */
	readonly month: number;
	readonly year: number;
	readonly today: Date;
	/** F si es un día hábil pasado, no feriado y posterior al inicio del registro (INV-C15), `X` si no. */
	readonly estadoDiaSinRegistro: (date: Date, feriadoKeys: Set<string>) => 'F' | 'X';
}
// #endregion

// #region Descriptors
const HOLIDAY: EduStatusDescriptor = { label: 'Feriado', tone: 'info' };
const ABSENT: EduStatusDescriptor = { ...EDU_ATTENDANCE_STATUS.absent, label: 'Faltaste' };
const UPCOMING: EduStatusDescriptor = { label: 'Por venir', tone: 'neutral' };
const NO_ENTRY_YET: EduStatusDescriptor = { label: 'Sin entrada aún', tone: 'neutral' };

function descriptorOf(code: string): EduStatusDescriptor {
	switch (code) {
		case 'A':
			return { ...EDU_ATTENDANCE_STATUS.present, label: 'Asististe' };
		case 'T':
			return { ...EDU_ATTENDANCE_STATUS.late, label: 'Tarde' };
		case 'F':
			return ABSENT;
		case 'J':
			return { ...EDU_ATTENDANCE_STATUS.justified, label: 'Justificado' };
		default:
			return EDU_ATTENDANCE_STATUS.unregistered;
	}
}

const NOTE_BY_CODE: Readonly<Record<string, string>> = {
	A: 'Tu entrada se registró dentro de la hora de ingreso.',
	T: 'Tu entrada se registró después de la hora de ingreso. Cuenta como asistencia.',
	F: 'No hay entrada ni salida registradas. Si crees que es un error, avisa a tu tutor.',
	J: 'El colegio justificó este día. No baja tu porcentaje.',
};
// #endregion

// #region Helpers
const WEEKDAY = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MONTH = [
	'enero',
	'febrero',
	'marzo',
	'abril',
	'mayo',
	'junio',
	'julio',
	'agosto',
	'setiembre',
	'octubre',
	'noviembre',
	'diciembre',
];

/** Texto de la celda: el estado y, si hay marcación, la hora de entrada en la línea siguiente. */
function cellText(label: string, time: string | null, isToday: boolean): string {
	if (time !== null) return `${label}\n${time}`;
	return isToday ? `Hoy\n${label}` : label;
}

/** Clave `YYYY-MM-DD` de un día local; une `days` con `details`. */
export function studentDayKey(date: Date): string {
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatTime(value: string | Date | null | undefined): string | null {
	if (!value) return null;
	return new Date(value).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false });
}

function longDate(date: Date): string {
	return `${WEEKDAY[date.getDay()]} ${date.getDate()} de ${MONTH[date.getMonth()]}`;
}
// #endregion

/**
 * Convierte la respuesta de `mis-asistencias` en días para `edu-month-calendar` y su detalle.
 * Solo **etiqueta** cada día: la cifra del mes sale de `resumen` (INV-C19), nunca de este recorrido.
 */
export function buildStudentMonth(input: StudentMonthInput): StudentMonth {
	const { detalle, feriados, month, year, today } = input;
	const feriadoKeys = new Set((feriados ?? []).map((f) => studentDayKey(new Date(f))));
	const rows = new Map(detalle.map((row) => [studentDayKey(new Date(row.fecha)), row]));
	const todayKey = studentDayKey(today);
	const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());

	const days: EduCalendarDay[] = [];
	const details = new Map<string, StudentDayDetail>();
	let hasWeekendRecord = false;

	const daysInMonth = new Date(year, month, 0).getDate();
	for (let day = 1; day <= daysInMonth; day++) {
		const date = new Date(year, month - 1, day);
		const key = studentDayKey(date);
		const weekend = date.getDay() === 0 || date.getDay() === 6;
		const row = rows.get(key);
		const title = longDate(date);

		let status: EduStatusDescriptor;
		let note: string;
		let entrada: string | null = null;
		let salida: string | null = null;
		let observacion: string | null = null;

		if (row) {
			const code = row.esJustificado ? 'J' : row.estadoCodigo;
			status = descriptorOf(code);
			note = NOTE_BY_CODE[code] ?? 'Este día no tiene un estado de asistencia.';
			entrada = formatTime(row.horaEntrada);
			salida = formatTime(row.horaSalida);
			observacion = row.observacion?.trim() || null;
			if (weekend) hasWeekendRecord = true;
		} else if (weekend) {
			continue;
		} else if (date > todayMidnight) {
			// * Días hábiles por venir: se muestran apagados y sin detalle (no se pueden seleccionar).
			days.push({ date, label: `${title}: ${UPCOMING.label}`, secondary: UPCOMING.label, status: UPCOMING, disabled: true });
			continue;
		} else if (key === todayKey) {
			status = NO_ENTRY_YET;
			note = 'Hoy no tiene una entrada registrada. Pasada la hora límite de ingreso, el día se cuenta como falta.';
		} else if (feriados !== undefined && input.estadoDiaSinRegistro(date, feriadoKeys) === 'F') {
			// * Sin la lista de feriados (undefined) no se distingue un feriado de una falta: no se infiere F.
			status = ABSENT;
			note = NOTE_BY_CODE['F'];
		} else if (feriadoKeys.has(key)) {
			status = HOLIDAY;
			note = 'Día feriado: no cuenta como día de clase.';
		} else {
			status = EDU_ATTENDANCE_STATUS.unregistered;
			note = 'No hay información de asistencia para este día.';
		}

		const missingTime = key === todayKey ? 'Aún sin registrar' : 'No registrada';

		days.push({
			date,
			label: `${title}: ${status.label}`,
			// * Palabra visible en la celda (no solo color): estado y, en otra línea, la hora de entrada.
			secondary: cellText(status.label, row ? (entrada ?? '—') : null, key === todayKey),
			status,
		});
		details.set(key, {
			title,
			status,
			entrada: entrada ?? missingTime,
			salida: salida ?? missingTime,
			note,
			observacion,
		});
	}

	return { days, details, hasWeekendRecord };
}
