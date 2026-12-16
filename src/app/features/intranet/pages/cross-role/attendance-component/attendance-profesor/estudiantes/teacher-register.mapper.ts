// #region Imports
import { EDU_ATTENDANCE_STATUS } from '@edu-ui';
import type { EduStatusDescriptor } from '@edu-ui';

import type { AsistenciaDetalle, EstudianteAsistencia } from '@data/models';
// #endregion

// #region Types
export interface RegisterDay {
	readonly key: string;
	readonly date: Date;
	readonly dayOfMonth: number;
	/** Inicial del día («L», «M», …) para el encabezado. */
	readonly initial: string;
	/** `mar 17`: se usa en los nombres accesibles. */
	readonly shortLabel: string;
	readonly isToday: boolean;
	readonly startsWeek: boolean;
}

export interface RegisterCell {
	/** `estudianteId` + día: identifica la celda al seleccionarla. */
	readonly key: string;
	readonly day: RegisterDay;
	/** `null` = día por venir o sin nada que mostrar: la celda no tiene botón. */
	readonly status: EduStatusDescriptor | null;
	readonly label: string;
	readonly canJustify: boolean;
	readonly canRemoveJustification: boolean;
	readonly entrada: string | null;
	readonly salida: string | null;
	readonly observacion: string | null;
}

export interface RegisterRow {
	readonly estudianteId: number;
	readonly nombre: string;
	readonly cells: readonly RegisterCell[];
	/** `undefined` = el servidor no envió `resumen`; `null` = sin base de cálculo. */
	readonly porcentaje: number | null | undefined;
	readonly percentLabel: string;
	readonly countsLabel: string | null;
}

export interface TeacherRegister {
	readonly days: readonly RegisterDay[];
	readonly rows: readonly RegisterRow[];
}

export interface RegisterTotals {
	readonly tardanzas: number;
	readonly faltas: number;
	readonly justificados: number;
}

export type RegisterSort = 'name' | 'lowest';

export interface TeacherRegisterInput {
	readonly students: readonly EstudianteAsistencia[];
	/** 1-12. */
	readonly month: number;
	readonly year: number;
	readonly today: Date;
	/** F si es un día hábil pasado, no feriado y posterior al inicio del registro (INV-C15), `X` si no. */
	readonly estadoDiaSinRegistro: (date: Date, feriadoKeys: Set<string>) => 'F' | 'X';
}
// #endregion

// #region Descriptors
export const REGISTER_HOLIDAY: EduStatusDescriptor = { label: 'Feriado', letter: '–', tone: 'info' };
export const REGISTER_PENDING_TODAY: EduStatusDescriptor = { label: 'Sin registro hoy', tone: 'neutral' };

const STATUS_BY_CODE: Readonly<Record<string, EduStatusDescriptor>> = {
	A: EDU_ATTENDANCE_STATUS.present,
	T: EDU_ATTENDANCE_STATUS.late,
	F: EDU_ATTENDANCE_STATUS.absent,
	J: EDU_ATTENDANCE_STATUS.justified,
};
// #endregion

// #region Helpers
const WEEKDAY_SHORT = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const WEEKDAY_INITIAL = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

export function registerDayKey(date: Date): string {
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatTime(value: string | null | undefined): string | null {
	if (!value) return null;
	return new Date(value).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false });
}

/** Lunes a viernes del mes, más los sábados o domingos que traigan alguna marcación (INV-C14). */
function buildDays(input: TeacherRegisterInput): RegisterDay[] {
	const { students, month, year, today } = input;
	const recorded = new Set(
		students.flatMap((s) => s.asistencias.map((row) => registerDayKey(new Date(row.fecha)))),
	);
	const todayKey = registerDayKey(today);
	const days: RegisterDay[] = [];
	const daysInMonth = new Date(year, month, 0).getDate();

	for (let day = 1; day <= daysInMonth; day++) {
		const date = new Date(year, month - 1, day);
		const key = registerDayKey(date);
		const weekday = date.getDay();
		if ((weekday === 0 || weekday === 6) && !recorded.has(key)) continue;
		days.push({
			key,
			date,
			dayOfMonth: day,
			initial: WEEKDAY_INITIAL[weekday],
			shortLabel: `${WEEKDAY_SHORT[weekday]} ${day}`,
			isToday: key === todayKey,
			startsWeek: weekday === 1,
		});
	}
	return days;
}

interface CellState {
	status: EduStatusDescriptor | null;
	canJustify: boolean;
	canRemoveJustification?: boolean;
}

function stateOfRecord(row: AsistenciaDetalle): CellState {
	const code = row.esJustificado ? 'J' : row.estadoCodigo;
	const justified = code === 'J';
	return {
		status: STATUS_BY_CODE[code] ?? EDU_ATTENDANCE_STATUS.unregistered,
		// * El servidor decide qué filas se pueden justificar; aquí no se repite la regla.
		canJustify: !justified && row.puedeJustificar,
		canRemoveJustification: justified,
	};
}

function stateWithoutRecord(
	day: RegisterDay,
	feriadoKeys: Set<string>,
	hasFeriados: boolean,
	input: TeacherRegisterInput,
): CellState {
	const weekday = day.date.getDay();
	const todayKey = registerDayKey(input.today);
	if (weekday === 0 || weekday === 6 || day.key > todayKey) return { status: null, canJustify: false };
	if (feriadoKeys.has(day.key)) return { status: REGISTER_HOLIDAY, canJustify: false };
	if (day.isToday) return { status: REGISTER_PENDING_TODAY, canJustify: true };
	// * Sin la lista de feriados no se distingue un feriado de una falta: no se infiere F.
	if (hasFeriados && input.estadoDiaSinRegistro(day.date, feriadoKeys) === 'F') {
		return { status: EDU_ATTENDANCE_STATUS.absent, canJustify: true };
	}
	return { status: EDU_ATTENDANCE_STATUS.unregistered, canJustify: false };
}

function buildRow(student: EstudianteAsistencia, days: readonly RegisterDay[], input: TeacherRegisterInput): RegisterRow {
	const records = new Map(student.asistencias.map((row) => [registerDayKey(new Date(row.fecha)), row]));
	const feriadoKeys = new Set((student.feriados ?? []).map((f) => registerDayKey(new Date(f))));

	const cells = days.map((day): RegisterCell => {
		const record = records.get(day.key);
		const state = record
			? stateOfRecord(record)
			: stateWithoutRecord(day, feriadoKeys, student.feriados !== undefined, input);
		return {
			key: `${student.estudianteId}|${day.key}`,
			day,
			status: state.status,
			label: state.status ? `${student.nombreCompleto}, ${day.shortLabel}: ${state.status.label}` : '',
			canJustify: state.canJustify,
			canRemoveJustification: state.canRemoveJustification ?? false,
			entrada: formatTime(record?.horaEntrada),
			salida: formatTime(record?.horaSalida),
			observacion: record?.observacion?.trim() || null,
		};
	});

	// * INV-C19: la cifra y los conteos vienen del servidor; no se recalculan desde las celdas.
	const resumen = student.resumen;
	return {
		estudianteId: student.estudianteId,
		nombre: student.nombreCompleto,
		cells,
		porcentaje: resumen ? resumen.porcentaje : undefined,
		percentLabel: !resumen ? '—' : resumen.porcentaje === null ? 'Sin registros' : `${resumen.porcentaje} %`,
		countsLabel: resumen ? `${resumen.tardanzas} T · ${resumen.faltas} F` : null,
	};
}
// #endregion

export function buildTeacherRegister(input: TeacherRegisterInput): TeacherRegister {
	const days = buildDays(input);
	return { days, rows: input.students.map((student) => buildRow(student, days, input)) };
}

/** `lowest`: menor porcentaje primero; quien no tiene cifra va al final. */
export function sortRegisterRows(rows: readonly RegisterRow[], sort: RegisterSort): RegisterRow[] {
	const byName = (a: RegisterRow, b: RegisterRow) => a.nombre.localeCompare(b.nombre, 'es');
	if (sort === 'name') return [...rows].sort(byName);
	const figure = (row: RegisterRow) => row.porcentaje ?? Number.POSITIVE_INFINITY;
	return [...rows].sort((a, b) => (figure(a) === figure(b) ? byName(a, b) : figure(a) - figure(b)));
}

/** Suma de conteos del servidor. `null` si falta el `resumen` de alguien: un total parcial engaña. */
export function registerTotals(students: readonly EstudianteAsistencia[]): RegisterTotals | null {
	const resumenes = students.flatMap((s) => (s.resumen ? [s.resumen] : []));
	if (students.length === 0 || resumenes.length !== students.length) return null;
	return resumenes.reduce<RegisterTotals>(
		(total, resumen) => ({
			tardanzas: total.tardanzas + resumen.tardanzas,
			faltas: total.faltas + resumen.faltas,
			justificados: total.justificados + resumen.justificados,
		}),
		{ tardanzas: 0, faltas: 0, justificados: 0 },
	);
}
