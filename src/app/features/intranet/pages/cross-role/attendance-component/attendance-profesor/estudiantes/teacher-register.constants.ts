import { REGISTER_HOLIDAY, REGISTER_PENDING_TODAY, RegisterSort } from './teacher-register.mapper';

export const MONTH_LABEL = new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric' });

export const SORT_OPTIONS: { label: string; value: RegisterSort }[] = [
	{ label: 'Por nombre', value: 'name' },
	{ label: 'Menor asistencia primero', value: 'lowest' },
];

/** Cómo leer la matriz: cada estado con su letra y su palabra, no solo color. */
export const REGISTER_LEGEND = [
	{ letter: 'A', label: 'Asistió', tone: 'success' },
	{ letter: 'T', label: 'Tardanza', tone: 'warn' },
	{ letter: 'F', label: 'Falta', tone: 'danger' },
	{ letter: 'J', label: 'Justificada', tone: 'violet' },
	{ letter: REGISTER_HOLIDAY.letter, label: REGISTER_HOLIDAY.label, tone: REGISTER_HOLIDAY.tone },
	{ letter: '', label: REGISTER_PENDING_TODAY.label, tone: REGISTER_PENDING_TODAY.tone },
];

export function firstOfMonth(date: Date): Date {
	return new Date(date.getFullYear(), date.getMonth(), 1);
}
