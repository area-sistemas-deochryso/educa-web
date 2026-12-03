// #region Implementation
// A = Asistió (ingreso dentro de +50min), T = Tardanza (+50min a +2h), F = Falta (después de +2h)
// J = Justificado (falta con justificación registrada)
// '-' = Pendiente (día futuro o de hoy sin hora aún)
// 'X' = No contabilizado (antes del 26/01/2026 o período vacacional)
export type AttendanceStatus = 'A' | 'T' | 'F' | 'J' | '-' | 'X';

export interface AttendanceDay {
	day: string;
	date: Date | null;
	status: AttendanceStatus;
	hora?: string | null;
}

export interface AttendanceWeek {
	week: string;
	days: AttendanceDay[];
	total: string;
}

export interface StatusCounts {
	T: number;
	A: number;
	F: number;
	J: number;
	'-': number;
	X: number;
}

export interface AttendanceTable {
	title: string;
	selectedMonth: number;
	selectedYear: number;
	weeks: AttendanceWeek[];
	counts: StatusCounts;
	columnTotals: string[];
	grandTotal: string;
	/** Encabezados de columna (5 = lun-vie, 6 = con sábado). Omitido → lun-vie. */
	dayHeaders?: string[];
}

// * Unified view: entry and exit of the same day in one cell.
export interface AttendanceMark {
	status: AttendanceStatus;
	hora: string | null;
}

export interface CombinedAttendanceDay {
	day: string;
	date: Date | null;
	ingreso: AttendanceMark;
	salida: AttendanceMark;
}

export interface CombinedAttendanceWeek {
	week: string;
	days: CombinedAttendanceDay[];
}

export interface CombinedAttendanceTable {
	title: string;
	selectedMonth: number;
	selectedYear: number;
	weeks: CombinedAttendanceWeek[];
	ingresosCounts: StatusCounts;
	salidasCounts: StatusCounts;
	/** Encabezados de columna (5 = lun-vie, 6 = con sábado). Omitido → lun-vie. */
	dayHeaders?: string[];
}

export interface MonthOption {
	label: string;
	value: number;
}
// #endregion
