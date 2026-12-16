import { EDU_ATTENDANCE_STATUS, EduAttendanceStatusKey, EduStackedBarSegment } from '@edu-ui';
import { AttendanceStatus, EstudianteAsistencia, RevisionDiaSalon } from '@data/models';

export type ClassroomSort = 'pending' | 'grade';

export type StudentFilter = 'all' | EduAttendanceStatusKey;

/** Una fila de la tabla del día, ya lista para pintar. */
export interface StudentRow {
	readonly estudianteId: number;
	readonly nombre: string;
	readonly dni: string;
	readonly entrada: string | null;
	readonly salida: string | null;
	readonly status: EduAttendanceStatusKey;
	readonly observacion: string | null;
	readonly canJustify: boolean;
	readonly canRemoveJustification: boolean;
}

export const FILTER_ORDER: readonly EduAttendanceStatusKey[] = ['present', 'late', 'absent', 'justified', 'unregistered'];

const STATUS_BY_CODE: Partial<Record<AttendanceStatus, EduAttendanceStatusKey>> = {
	A: 'present',
	T: 'late',
	F: 'absent',
	J: 'justified',
};

/** `missingState` es lo que el servidor dice de quien no tiene ninguna fila ese día (`INV-C15`). */
export function toStudentRow(student: EstudianteAsistencia, missingState: 'F' | '-'): StudentRow {
	const record = student.asistencias[0];
	const code: AttendanceStatus = record?.estadoCodigo ?? missingState;
	const justified = code === 'J';
	return {
		estudianteId: student.estudianteId,
		nombre: student.nombreCompleto,
		dni: student.dni,
		entrada: record?.horaEntrada ?? null,
		salida: record?.horaSalida ?? null,
		status: STATUS_BY_CODE[code] ?? 'unregistered',
		observacion: record?.observacion || null,
		// Quien asistió no admite justificación.
		canJustify: !justified && code !== 'A' && (record?.puedeJustificar ?? true),
		canRemoveJustification: justified,
	};
}

/** `grade` respeta el orden del servidor (grado y sección). */
export function sortClassrooms(salons: readonly RevisionDiaSalon[], sort: ClassroomSort): RevisionDiaSalon[] {
	return sort === 'grade' ? [...salons] : [...salons].sort((a, b) => b.sinRegistro - a.sinRegistro);
}

export function classroomSegments(salon: RevisionDiaSalon): EduStackedBarSegment[] {
	const { present, late, absent, justified, unregistered } = EDU_ATTENDANCE_STATUS;
	return [
		{ label: present.label, tone: present.tone, value: salon.presentes },
		{ label: late.label, tone: late.tone, value: salon.tardanzas },
		{ label: absent.label, tone: absent.tone, value: salon.faltas },
		{ label: justified.label, tone: justified.tone, value: salon.justificados },
		{ label: unregistered.label, tone: unregistered.tone, value: salon.pendientes },
	];
}

export function toIsoDate(date: Date): string {
	const month = String(date.getMonth() + 1).padStart(2, '0');
	const day = String(date.getDate()).padStart(2, '0');
	return `${date.getFullYear()}-${month}-${day}`;
}
