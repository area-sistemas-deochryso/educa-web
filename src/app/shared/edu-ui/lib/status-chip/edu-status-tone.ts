/** Tono visual de un estado. El significado lo lleva siempre el texto; el tono solo lo refuerza. */
export type EduStatusTone = 'success' | 'warn' | 'danger' | 'violet' | 'info' | 'neutral';

export interface EduStatusDescriptor {
	/** Texto visible y nombre accesible del estado. */
	readonly label: string;
	/** Letra corta para celdas compactas (matriz); ausente = sin letra. */
	readonly letter?: string;
	readonly tone: EduStatusTone;
}

export type EduAttendanceStatusKey = 'present' | 'late' | 'absent' | 'justified' | 'unregistered';

export type EduTaskStatusKey = 'pending' | 'draft' | 'submitted' | 'graded' | 'overdue';

/** Presentación de los estados de asistencia. Los datos de dominio llegan ya decididos del servidor. */
export const EDU_ATTENDANCE_STATUS: Readonly<Record<EduAttendanceStatusKey, EduStatusDescriptor>> = {
	present: { label: 'Asistió', letter: 'A', tone: 'success' },
	late: { label: 'Tardanza', letter: 'T', tone: 'warn' },
	absent: { label: 'Falta', letter: 'F', tone: 'danger' },
	justified: { label: 'Justificada', letter: 'J', tone: 'violet' },
	unregistered: { label: 'Sin registro', tone: 'neutral' },
};

/** Presentación de los estados de una tarea. */
export const EDU_TASK_STATUS: Readonly<Record<EduTaskStatusKey, EduStatusDescriptor>> = {
	pending: { label: 'Pendiente', tone: 'warn' },
	draft: { label: 'Borrador', tone: 'neutral' },
	submitted: { label: 'Entregada', tone: 'info' },
	graded: { label: 'Calificada', tone: 'success' },
	overdue: { label: 'Vencida', tone: 'danger' },
};
