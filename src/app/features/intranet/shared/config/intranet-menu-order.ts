// #region Imports
import type { UserRole } from '@core/services/auth';
import type { ModuloId } from '@shared/constants';
// #endregion

// #region Orden de grupos por módulo y rol
/**
 * Orden de las entradas de primer nivel (grupos y hojas sueltas, por label) de cada módulo:
 * uso diario primero, luego configuración, y lo técnico al final. Reemplaza el orden alfabético.
 * Fuente única: el menú (`hubItems`/`groupItems`) y las pills de hubs hermanos la consumen.
 * Entradas no listadas van al final, en orden alfabético. `inicio` no se lista: conserva el orden
 * de declaración (Inicio, Ayuda).
 */
const MODULE_GROUP_ORDER: Partial<Record<ModuloId, readonly string[]>> = {
	estudiante: ['Mi Aula', 'Mi Seguimiento', 'Mensajes', 'Calendario', 'Videoconferencias'],
	profesor: ['Mi Aula', 'Mi Seguimiento', 'Mensajes', 'Calendario', 'Videoconferencias'],
	administrador: [
		'Asistencia',
		'Pagos',
		'Matrícula',
		'Académico',
		'Personas',
		'Comunicación',
		'Permisos',
		'Ayuda',
		'Monitoreo',
		'Diagnóstico',
		'Herramientas',
	],
	apoderado: ['Asistencia diaria', 'Calendario', 'Notificaciones', 'Horarios', 'Cursos'],
};

/** Override por rol dentro de un módulo compartido (el cluster administrador): lo propio del rol primero. */
const ROLE_GROUP_ORDER: Partial<Record<ModuloId, Partial<Record<UserRole, readonly string[]>>>> = {
	administrador: {
		'Coordinador Académico': [
			'Académico',
			'Asistencia',
			'Comunicación',
			'Personas',
			'Pagos',
			'Matrícula',
			'Permisos',
			'Ayuda',
			'Monitoreo',
			'Diagnóstico',
			'Herramientas',
		],
	},
};

/** Lista de orden vigente para el módulo y rol (override del rol si existe, si no la del módulo). */
export function groupOrderFor(moduloId?: ModuloId, rol?: UserRole): readonly string[] {
	if (!moduloId) return [];
	return (rol && ROLE_GROUP_ORDER[moduloId]?.[rol]) ?? MODULE_GROUP_ORDER[moduloId] ?? [];
}

/**
 * Comparador de entradas de primer nivel por label. Listadas: por posición. No listadas: después,
 * alfabético — salvo `inicio` (sin lista), que mantiene el orden de declaración (comparador 0, sort estable).
 */
export function compareGroupLabels(moduloId?: ModuloId, rol?: UserRole): (a: string, b: string) => number {
	const order = groupOrderFor(moduloId, rol);
	const rank = (label: string): number => {
		const idx = order.indexOf(label);
		return idx === -1 ? Number.POSITIVE_INFINITY : idx;
	};
	return (a, b) => {
		const ra = rank(a);
		const rb = rank(b);
		if (ra !== rb) return ra < rb ? -1 : 1;
		if (ra === Number.POSITIVE_INFINITY && moduloId !== 'inicio') return a.localeCompare(b, 'es');
		return 0;
	};
}
// #endregion

// #region Orden de items dentro de un grupo
/** Comparador por `order` explícito; sin `order` conserva el orden de declaración (sort estable → 0). */
export function compareByOrder(a: { order?: number }, b: { order?: number }): number {
	return (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER);
}
// #endregion
