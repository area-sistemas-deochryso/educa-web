// #region Imports
import type { SectionHubView } from '@intranet-shared/config/intranet-menu-hubs';
// #endregion

// #region Tema por hub
export type HubIllustration = 'coin' | 'calendar' | 'book' | 'chat' | 'lock' | 'help' | 'chart' | 'pulse' | 'people' | 'tools' | 'generic';

export interface HubTheme {
	/** Inicio del degradado. Ambos acentos deben dar >= 4,5:1 con texto blanco (lo verifica hub-themes.spec); en modo oscuro el hero los oscurece. */
	accent1: string;
	accent2: string;
	title: string;
	tagline: string;
	illustration: HubIllustration;
	/** Ruta de la acción principal; solo se muestra si el usuario puede abrirla (ver `resolveHubPrimaryAction`). */
	primaryRoute?: string;
}

/** Tema neutro para grupos sin entrada propia en `HUB_THEMES`. */
export const DEFAULT_HUB_THEME: HubTheme = {
	accent1: '#334155',
	accent2: '#475569',
	title: 'Sección',
	tagline: 'Accede a las páginas de esta sección.',
	illustration: 'generic',
};

/** Clave del tema: `${moduloId}|${group.label}` (misma convención que `OWN_HUBS`). */
export function hubThemeKey(moduloId: string, groupLabel: string): string {
	return `${moduloId}|${groupLabel}`;
}

export const HUB_THEMES: Record<string, HubTheme> = {
	// --- Administrador ---
	'administrador|Asistencia': {
		accent1: '#1e40af',
		accent2: '#2563eb',
		title: 'Asistencia',
		tagline: 'Registra, corrige y revisa la asistencia de toda la institución.',
		illustration: 'calendar',
		primaryRoute: '/intranet/asistencia',
	},
	'administrador|Pagos': {
		accent1: '#166534',
		accent2: '#15803d',
		title: 'Pagos y cobranza',
		tagline: 'Cobra, consulta estados de cuenta y mantén los pagos al día.',
		illustration: 'coin',
		primaryRoute: '/intranet/admin/pagos/registrar',
	},
	'administrador|Matrícula': {
		accent1: '#9a3412',
		accent2: '#c2410c',
		title: 'Matrícula',
		tagline: 'Registra las fichas de inscripción y promueve a los postulantes a estudiantes.',
		illustration: 'people',
		primaryRoute: '/intranet/admin/matricula',
	},
	'administrador|Académico': {
		accent1: '#3730a3',
		accent2: '#4f46e5',
		title: 'Gestión académica',
		tagline: 'Cursos, salones, horarios y rendimiento en un solo lugar.',
		illustration: 'book',
		primaryRoute: '/intranet/admin/cursos',
	},
	'administrador|Comunicación': {
		accent1: '#6d28d9',
		accent2: '#c2410c',
		title: 'Comunicación',
		tagline: 'Avisa a las familias y mantén el calendario institucional.',
		illustration: 'chat',
		primaryRoute: '/intranet/admin/notificaciones',
	},
	'administrador|Personas': {
		accent1: '#0f5f73',
		accent2: '#0e7490',
		title: 'Personas',
		tagline: 'Estudiantes, profesores y personal: datos, cuentas y calidad de la información.',
		illustration: 'people',
		primaryRoute: '/intranet/admin/usuarios',
	},
	'administrador|Permisos': {
		accent1: '#334155',
		accent2: '#475569',
		title: 'Permisos y accesos',
		tagline: 'Define quién puede ver y hacer qué en la intranet.',
		illustration: 'lock',
		primaryRoute: '/intranet/admin/permisos/roles',
	},
	'administrador|Ayuda': {
		accent1: '#075985',
		accent2: '#0369a1',
		title: 'Ayuda y soporte',
		tagline: 'Atiende tickets y mantén las preguntas frecuentes.',
		illustration: 'help',
		primaryRoute: '/intranet/admin/ayuda/tickets/bandeja',
	},
	'administrador|Monitoreo': {
		accent1: '#92400e',
		accent2: '#b45309',
		title: 'Monitoreo',
		tagline: 'Correos, incidencias y seguridad del sistema.',
		illustration: 'chart',
		primaryRoute: '/intranet/admin/monitoreo/incidencias/errores',
	},
	'administrador|Diagnóstico': {
		accent1: '#115e59',
		accent2: '#0f766e',
		title: 'Diagnóstico',
		tagline: 'Salud del runtime y de la base de datos.',
		illustration: 'pulse',
		primaryRoute: '/intranet/admin/sistema/runtime-health',
	},
	'administrador|Herramientas': {
		accent1: '#374151',
		accent2: '#4b5563',
		title: 'Herramientas',
		tagline: 'Utilidades de apoyo y pruebas del sistema.',
		illustration: 'tools',
		primaryRoute: '/intranet/admin/campus',
	},
	// --- Estudiante ---
	'estudiante|Mi Aula': {
		accent1: '#3730a3',
		accent2: '#4f46e5',
		title: 'Mi aula',
		tagline: 'Tus cursos, salones y horario.',
		illustration: 'book',
		primaryRoute: '/intranet/estudiante/horarios',
	},
	'estudiante|Mi Seguimiento': {
		accent1: '#1e40af',
		accent2: '#2563eb',
		title: 'Mi seguimiento',
		tagline: 'Notas, asistencia, rendimiento y pagos.',
		illustration: 'chart',
		primaryRoute: '/intranet/estudiante/notas',
	},
	'estudiante|Mensajes': {
		accent1: '#6d28d9',
		accent2: '#7c3aed',
		title: 'Mensajes',
		tagline: 'Anuncios y mensajería con tus profesores.',
		illustration: 'chat',
		primaryRoute: '/intranet/estudiante/mensajeria',
	},
	// --- Profesor ---
	'profesor|Mi Aula': {
		accent1: '#3730a3',
		accent2: '#4f46e5',
		title: 'Mi aula',
		tagline: 'Tus cursos, salones y horario.',
		illustration: 'book',
		primaryRoute: '/intranet/profesor/horarios',
	},
	'profesor|Mi Seguimiento': {
		accent1: '#1e40af',
		accent2: '#2563eb',
		title: 'Mi seguimiento',
		tagline: 'Calificaciones, asistencia y justificaciones de tus cursos.',
		illustration: 'chart',
		primaryRoute: '/intranet/asistencia',
	},
	'profesor|Mensajes': {
		accent1: '#6d28d9',
		accent2: '#7c3aed',
		title: 'Mensajes',
		tagline: 'Foro y mensajería con tus estudiantes.',
		illustration: 'chat',
		primaryRoute: '/intranet/profesor/mensajeria',
	},
};

export function resolveHubTheme(moduloId: string, groupLabel: string): HubTheme {
	return HUB_THEMES[hubThemeKey(moduloId, groupLabel)] ?? DEFAULT_HUB_THEME;
}
// #endregion

// #region Acción principal
export interface HubPrimaryAction {
	label: string;
	route: string;
	queryParams?: Record<string, string>;
}

/**
 * Acción principal del hero: solo si la ruta del tema está entre las páginas que el usuario puede abrir
 * (el `hub` ya viene filtrado por permisos). Si no, `null` y el hero no muestra botón.
 */
export function resolveHubPrimaryAction(theme: HubTheme, hub: SectionHubView | null): HubPrimaryAction | null {
	if (!theme.primaryRoute || !hub) return null;
	for (const section of hub.sections) {
		const item = section.items.find((i) => i.route === theme.primaryRoute);
		if (item) return { label: item.label, route: item.route, queryParams: item.queryParams };
	}
	return null;
}
// #endregion
