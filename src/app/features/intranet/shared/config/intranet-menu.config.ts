// #region Imports
import { NavMenuItem } from '@intranet-shared/components/layout/intranet-layout/components';
import { environment } from '@config/environment';
import { ModuloId, MODULOS } from '@shared/constants';
import { CapabilityCode } from '@shared/types';
import { UserRole } from '@core/services/auth';
import type { MenuRouteAccess } from './intranet-menu-access';
import { filterMenuItems } from './intranet-menu-hubs';
import { groupItems, hubItems } from './intranet-menu-tree';

// #endregion

// #region Tipos
type FeatureFlag = keyof typeof environment.features;

export type PreviewLayout =
	| 'admin-table'
	| 'admin-schedule'
	| 'admin-notif'
	| 'week-schedule'
	| 'attendance'
	| 'grades'
	| 'forum'
	| 'messaging'
	| 'course-cards'
	| 'salon-tabs'
	| 'home-dashboard'
	| 'calendar'
	| 'video-call'
	| 'campus-map'
	| 'load-test'
	| 'system-metrics'
	| 'hub-tiles'
	| 'kanban'
	| 'bar-chart'
	| 'faq-tabs';

export interface MenuItemDef {
	route: string;
	label: string;
	icon: string;
	capability: CapabilityCode;
	modulo: ModuloId;
	exact?: boolean;
	/** Hoja de Monitoreo con `CAP_Ruta` propia: no exige la del panel (ver `monitoreo-access.ts`). */
	standalonePermission?: boolean;
	featureFlag?: FeatureFlag;
	queryParams?: Record<string, string>;
	group?: { label: string; icon: string };
	/**
	 * Cadena de sub-agrupaciones dentro de `group` (niveles 2+ de anidamiento) — cada elemento
	 * es un nivel de submenú. Ej. `[{label:'Admin'}, {label:'Gestión diaria'}]` anida el item dos
	 * niveles: `group` → "Admin" → "Asistencias" → item. Usado tanto para juntar páginas
	 * relacionadas bajo un wrapper (Admin: Asistencias + Permisos Salud) como para colapsar tabs
	 * de una misma página en un único submenú (Gestión diaria: Editar registros + Reportes), en vez de que
	 * todo aparezca como entradas sueltas al mismo nivel que páginas hermanas reales.
	 */
	subgroup?: { label: string; icon: string }[];
	/** Posición dentro de su hub/grupo (menor = antes; frecuencia de uso). Sin `order` conserva el orden de declaración. */
	order?: number;
	preview?: PreviewLayout;
	description?: string;
	/** Nombres alternativos que también encuentran la página en la búsqueda (Ctrl+K), p. ej. el nombre anterior. */
	aliases?: string[];
	/**
	 * Restringe este ítem a roles específicos, aunque la capability sea más amplia.
	 * Necesario para duplicados de módulos por rol (brief 444): dos MenuItemDef pueden
	 * compartir `capability` (ej. `ASISTENCIA` en `administrador` y `apoderado`) — sin esta
	 * restricción, un usuario con esa capability vería el módulo de CADA duplicado, aunque
	 * su rol real solo corresponda a uno.
	 */
	soloParaRol?: UserRole[];
	/**
	 * Frecuencia de uso para el hub de sección (SSOT): `daily` (default) va en «Cada día»; `occasional`
	 * (configuración, importaciones, mantenimiento) va en «Ocasional / preparación», más discreto.
	 */
	frequency?: 'daily' | 'occasional';
}

/** Roles del cluster administrativo (comparten el módulo `administrador`). */
export const ADMIN_ROLES: UserRole[] = ['Director', 'Asistente Administrativo', 'Promotor', 'Coordinador Académico', 'Administrador'];

/** Módulo con sus items filtrados por permisos y feature flags. */
export interface ModuloMenu {
	id: ModuloId;
	label: string;
	icon: string;
	/** Lo que muestra el menú: cada `group` colapsa en UNA hoja que apunta a su hub; items sin group quedan como hojas. */
	items: NavMenuItem[];
	/**
	 * Árbol completo (grupos > subgrupos > páginas) con TODAS las páginas accesibles. No se muestra como menú:
	 * alimenta la búsqueda/Ctrl+K, el breadcrumb y la detección de módulo por URL.
	 */
	searchItems: NavMenuItem[];
}
// #endregion

// #region Items del menú (flat, declarativo)
export const MENU_ITEMS: MenuItemDef[] = [
	// --- Inicio ---
	{ route: '/intranet', label: 'Inicio', icon: 'pi pi-home', capability: 'INTRANET', modulo: 'inicio', exact: true, preview: 'home-dashboard', description: 'Página principal de la intranet' },
	// Ayuda (xrepo-panel-ayuda-intranet F4) — capability 'INTRANET' (misma que Inicio, sin soloParaRol):
	// visible a todo usuario logueado, sin gate de capability propio para la página.
	{ route: '/intranet/ayuda', label: 'Ayuda', icon: 'pi pi-question-circle', capability: 'INTRANET', modulo: 'inicio', preview: 'faq-tabs', description: 'Preguntas frecuentes, tickets y salud de tu sede' },

	// --- Estudiante ---
	{ route: '/intranet/estudiante/cursos', label: 'Mis Cursos', icon: 'pi pi-book', capability: 'CURSOS_ESTUDIANTE_PAGE_API_VIEW', modulo: 'estudiante', order: 2, featureFlag: 'estudiante', group: { label: 'Mi Aula', icon: 'pi pi-graduation-cap' }, preview: 'course-cards', description: 'Contenido y materiales de tus cursos' },
	{ route: '/intranet/estudiante/salones', label: 'Mis Salones', icon: 'pi pi-building', capability: 'SALONES_ESTUDIANTE_PAGE_VIEW', modulo: 'estudiante', order: 3, featureFlag: 'estudiante', group: { label: 'Mi Aula', icon: 'pi pi-graduation-cap' }, preview: 'salon-tabs', description: 'Ver tus salones asignados' },
	{ route: '/intranet/estudiante/horarios', label: 'Mi Horario', icon: 'pi pi-clock', capability: 'HORARIOS_ESTUDIANTE_PAGE_VIEW', modulo: 'estudiante', order: 1, featureFlag: 'estudiante', group: { label: 'Mi Aula', icon: 'pi pi-graduation-cap' }, preview: 'week-schedule', description: 'Ver tu horario semanal de clases' },
	{ route: '/intranet/estudiante/notas', label: 'Mis Calificaciones', icon: 'pi pi-chart-bar', capability: 'CALIFICACIONES_ESTUDIANTE_PAGE_VIEW', modulo: 'estudiante', order: 2, featureFlag: 'estudiante', group: { label: 'Mi Seguimiento', icon: 'pi pi-user' }, preview: 'grades', description: 'Consultar tus calificaciones' },
	{ route: '/intranet/estudiante/asistencia', label: 'Asistencia por curso', icon: 'pi pi-check-square', capability: 'ASISTENCIA_ESTUDIANTE_PAGE_VIEW', modulo: 'estudiante', order: 3, featureFlag: 'estudiante', group: { label: 'Mi Seguimiento', icon: 'pi pi-user' }, preview: 'attendance', description: 'Revisar tu asistencia en cada curso' },
	{ route: '/intranet/estudiante/rendimiento', label: 'Mi Rendimiento', icon: 'pi pi-chart-line', capability: 'REPORTES_RENDIMIENTO', modulo: 'estudiante', order: 4, featureFlag: 'estudiante', group: { label: 'Mi Seguimiento', icon: 'pi pi-user' }, description: 'Ver tu tendencia de rendimiento académico' },
	{ route: '/intranet/asistencia', label: 'Asistencia diaria', icon: 'pi pi-chart-line', capability: 'ASISTENCIA', modulo: 'estudiante', order: 1, soloParaRol: ['Estudiante'], featureFlag: 'estudiante', group: { label: 'Mi Seguimiento', icon: 'pi pi-user' }, preview: 'attendance', description: 'Tu mes de un vistazo: porcentaje, días y detalle de entrada y salida' },
	{ route: '/intranet/estudiante/mis-pagos', label: 'Mis Pagos', icon: 'pi pi-wallet', capability: 'PAGOS_ESTUDIANTE_PAGE_API_VIEW', modulo: 'estudiante', order: 5, featureFlag: 'estudiante', group: { label: 'Mi Seguimiento', icon: 'pi pi-user' }, description: 'Consulta tus cuotas y pagos registrados' },
	{ route: '/intranet/estudiante/foro', label: 'Anuncios', icon: 'pi pi-comments', capability: 'FORO_ESTUDIANTE_PAGE_USE', modulo: 'estudiante', order: 2, featureFlag: 'estudiante', group: { label: 'Mensajes', icon: 'pi pi-inbox' }, preview: 'forum', description: 'Ver publicaciones del profesor' },
	{ route: '/intranet/estudiante/mensajeria', label: 'Mensajería', icon: 'pi pi-envelope', capability: 'MENSAJERIA_ESTUDIANTE_PAGE_USE', modulo: 'estudiante', order: 1, featureFlag: 'estudiante', group: { label: 'Mensajes', icon: 'pi pi-inbox' }, preview: 'messaging', description: 'Enviar y recibir mensajes' },
	// Compartido (duplicado, ver §1 brief 444) — capability sin dueño de rol fijo, soloParaRol evita que otros roles con la misma capability disparen este módulo
	{ route: '/intranet/calendario', label: 'Calendario', icon: 'pi pi-calendar', capability: 'CALENDARIO_PAGE_USE', modulo: 'estudiante', featureFlag: 'calendario', soloParaRol: ['Estudiante'], preview: 'calendar', description: 'Calendario de eventos y actividades' },
	{ route: '/intranet/videoconferencias', label: 'Videoconferencias', icon: 'pi pi-video', capability: 'VIDEOCONFERENCIAS_PAGE_USE', modulo: 'estudiante', featureFlag: 'videoconferencias', soloParaRol: ['Estudiante'], group: { label: 'Mi Aula', icon: 'pi pi-graduation-cap' }, preview: 'video-call', description: 'Salas de videoconferencia' },

	// --- Profesor ---
	{ route: '/intranet/profesor/cursos', label: 'Mis Cursos', icon: 'pi pi-book', capability: 'CURSOS_PROFESOR_PAGE_VIEW', modulo: 'profesor', order: 2, featureFlag: 'profesor', group: { label: 'Mi Aula', icon: 'pi pi-graduation-cap' }, preview: 'course-cards', description: 'Contenido y materiales de tus cursos' },
	{ route: '/intranet/profesor/salones', label: 'Mis Salones', icon: 'pi pi-building', capability: 'SALONES_PROFESOR_PAGE_VIEW', modulo: 'profesor', order: 3, featureFlag: 'profesor', group: { label: 'Mi Aula', icon: 'pi pi-graduation-cap' }, preview: 'salon-tabs', description: 'Ver los salones asignados' },
	{ route: '/intranet/profesor/horarios', label: 'Mi Horario', icon: 'pi pi-clock', capability: 'HORARIOS_PROFESOR_PAGE_VIEW', modulo: 'profesor', order: 1, featureFlag: 'profesor', group: { label: 'Mi Aula', icon: 'pi pi-graduation-cap' }, preview: 'week-schedule', description: 'Ver tu horario semanal de clases' },
	{ route: '/intranet/profesor/calificaciones', label: 'Mis Calificaciones', icon: 'pi pi-chart-bar', capability: 'CALIFICACIONES_PROFESOR_PAGE_VIEW', modulo: 'profesor', order: 2, featureFlag: 'profesor', group: { label: 'Mi Seguimiento', icon: 'pi pi-user' }, preview: 'grades', description: 'Registrar y consultar notas' },
	{ route: '/intranet/profesor/asistencia', label: 'Asistencia de mis cursos', icon: 'pi pi-check-square', capability: 'ASISTENCIA_PROFESOR_PAGE_VIEW', modulo: 'profesor', order: 1, featureFlag: 'profesor', group: { label: 'Mi Seguimiento', icon: 'pi pi-user' }, preview: 'attendance', description: 'Pasar lista de tus estudiantes' },
	{ route: '/intranet/asistencia', label: 'Asistencia diaria', icon: 'pi pi-chart-line', capability: 'ASISTENCIA', modulo: 'profesor', order: 5, soloParaRol: ['Profesor'], featureFlag: 'profesor', group: { label: 'Mi Seguimiento', icon: 'pi pi-user' }, preview: 'attendance', description: 'Historial mensual propio y de tus salones' },
	// Plan 101 F4 — misma ruta que la entrada admin de abajo (soloParaRol distingue), mismo
	// patrón de "múltiples entradas de menú → misma ruta" de AttendanceComponent (brief 559).
	{ route: '/intranet/justificacion-asistencia', label: 'Justificaciones', icon: 'pi pi-file-check', capability: 'JUSTIFICACION_ASISTENCIA_API_APPROVE', modulo: 'profesor', order: 3, soloParaRol: ['Profesor'], featureFlag: 'profesor', group: { label: 'Mi Seguimiento', icon: 'pi pi-user' }, preview: 'admin-table', description: 'Aprobar o rechazar justificaciones de inasistencia de tus estudiantes' },
	// Brief 444: movido de "Mi Aula" (académico) a "Mi Seguimiento" — es actividad de seguimiento, no de estructura
	// Brief 507: renombrado de "Notas y Asistencia" a "Resumen de Salones" — colisionaba de nombre con "Mi Asistencia"
	// (ambos bajo "Mi Seguimiento"): esta es un dashboard resumen de todos los salones, "Mi Asistencia" es la acción de pasar lista.
	{ route: '/intranet/profesor/final-salones', label: 'Resumen de Salones', icon: 'pi pi-th-large', capability: 'SALONES_PROFESOR_FINAL_PAGE_VIEW', modulo: 'profesor', order: 4, featureFlag: 'profesor', group: { label: 'Mi Seguimiento', icon: 'pi pi-user' }, preview: 'admin-table', description: 'Aprobación, asistencia y notas por salón' },
	{ route: '/intranet/profesor/foro', label: 'Foro', icon: 'pi pi-comments', capability: 'FORO_PROFESOR_PAGE_USE', modulo: 'profesor', order: 2, featureFlag: 'profesor', group: { label: 'Mensajes', icon: 'pi pi-inbox' }, preview: 'forum', description: 'Participar en discusiones del aula' },
	{ route: '/intranet/profesor/mensajeria', label: 'Mensajería', icon: 'pi pi-envelope', capability: 'MENSAJERIA_PROFESOR_PAGE_USE', modulo: 'profesor', order: 1, featureFlag: 'profesor', group: { label: 'Mensajes', icon: 'pi pi-inbox' }, preview: 'messaging', description: 'Enviar y recibir mensajes' },
	// Compartido (duplicado, ver §1 brief 444) — capability sin dueño de rol fijo, soloParaRol evita que otros roles con la misma capability disparen este módulo
	{ route: '/intranet/calendario', label: 'Calendario', icon: 'pi pi-calendar', capability: 'CALENDARIO_PAGE_USE', modulo: 'profesor', featureFlag: 'calendario', soloParaRol: ['Profesor'], preview: 'calendar', description: 'Calendario de eventos y actividades' },
	{ route: '/intranet/videoconferencias', label: 'Videoconferencias', icon: 'pi pi-video', capability: 'VIDEOCONFERENCIAS_PAGE_USE', modulo: 'profesor', featureFlag: 'videoconferencias', soloParaRol: ['Profesor'], group: { label: 'Mi Aula', icon: 'pi pi-graduation-cap' }, preview: 'video-call', description: 'Salas de videoconferencia' },

	// --- Administrador (cluster: Director, Asistente Administrativo, Promotor, Coordinador Académico, Administrador) ---
	// soloParaRol en TODOS los items de este módulo: varias capabilities ADMIN_* también las tiene Apoderado
	// (ver quick-access.config.ts) — sin esta restricción, Apoderado dispararía este módulo con esos items sueltos.
	{ route: '/intranet/admin/cursos', label: 'Cursos', icon: 'pi pi-book', capability: 'CURSOS_PAGE_VIEW', modulo: 'administrador', order: 2, soloParaRol: ADMIN_ROLES, group: { label: 'Académico', icon: 'pi pi-graduation-cap' }, preview: 'admin-table', description: 'Administrar cursos y materias' },
	{ route: '/intranet/admin/salones', label: 'Salones', icon: 'pi pi-building', capability: 'SALONES_PAGE_VIEW', modulo: 'administrador', order: 3, soloParaRol: ADMIN_ROLES, group: { label: 'Académico', icon: 'pi pi-graduation-cap' }, preview: 'salon-tabs', description: 'Gestionar aulas y secciones' },
	{ route: '/intranet/admin/horarios', label: 'Horarios', icon: 'pi pi-calendar', capability: 'HORARIOS_PAGE_VIEW', modulo: 'administrador', order: 1, soloParaRol: ADMIN_ROLES, group: { label: 'Académico', icon: 'pi pi-graduation-cap' }, preview: 'admin-schedule', description: 'Configurar horarios escolares' },
	// Brief 495 (P91 F2) — capability de página nueva y separada de `REPORTES_RENDIMIENTO`
	// (capability de datos que valida el propio endpoint), mismo patrón que
	// `ASISTENCIA_ADMIN_PAGE_VIEW` (página) vs `ASISTENCIA`/`ASISTENCIA_ADMIN` (datos).
	{ route: '/intranet/admin/rendimiento', label: 'Rendimiento', icon: 'pi pi-chart-line', capability: 'RENDIMIENTO_ADMIN_PAGE_VIEW', modulo: 'administrador', order: 4, soloParaRol: ADMIN_ROLES, group: { label: 'Académico', icon: 'pi pi-graduation-cap' }, preview: 'bar-chart', description: 'Rendimiento académico institucional por curso, resaltando desvíos' },
	{ route: '/intranet/admin/asistencias/gestion', label: 'Editar registros', icon: 'pi pi-cog', capability: 'ASISTENCIA_ADMIN_PAGE_VIEW', modulo: 'administrador', order: 2, soloParaRol: ADMIN_ROLES, group: { label: 'Asistencia', icon: 'pi pi-clock' }, subgroup: [{ label: 'Admin', icon: 'pi pi-cog' }, { label: 'Gestión diaria', icon: 'pi pi-clock' }], preview: 'attendance', description: 'Editar y corregir registros de asistencia' },
	{ route: '/intranet/admin/asistencias/reportes', label: 'Reportes', icon: 'pi pi-chart-bar', capability: 'ASISTENCIA_ADMIN_PAGE_VIEW', modulo: 'administrador', order: 4, soloParaRol: ADMIN_ROLES, group: { label: 'Asistencia', icon: 'pi pi-clock' }, subgroup: [{ label: 'Admin', icon: 'pi pi-cog' }, { label: 'Gestión diaria', icon: 'pi pi-clock' }], preview: 'admin-table', description: 'Estadísticas y exportación de asistencia' },
	{ route: '/intranet/admin/asistencias/panel', label: 'Panel', icon: 'pi pi-th-large', capability: 'ASISTENCIA_ADMIN_PAGE_VIEW', modulo: 'administrador', order: 3, soloParaRol: ADMIN_ROLES, group: { label: 'Asistencia', icon: 'pi pi-clock' }, subgroup: [{ label: 'Admin', icon: 'pi pi-cog' }, { label: 'Gestión diaria', icon: 'pi pi-clock' }], preview: 'admin-table', description: 'Panel administrativo con estadísticas por sede y rango de fechas' },
	{ route: '/intranet/admin/permisos-salud', label: 'Permisos Salud', icon: 'pi pi-heart', capability: 'PERMISOS_SALUD_PAGE_VIEW', modulo: 'administrador', order: 6, soloParaRol: ADMIN_ROLES, group: { label: 'Asistencia', icon: 'pi pi-clock' }, subgroup: [{ label: 'Admin', icon: 'pi pi-cog' }], preview: 'admin-table', description: 'Permisos de salida y justificaciones médicas' },
	// Plan 101 F4 — misma ruta que la entrada profesor de arriba (soloParaRol distingue).
	{ route: '/intranet/justificacion-asistencia', label: 'Justificaciones', icon: 'pi pi-file-check', capability: 'JUSTIFICACION_ASISTENCIA_API_APPROVE', modulo: 'administrador', order: 5, soloParaRol: ADMIN_ROLES, group: { label: 'Asistencia', icon: 'pi pi-clock' }, subgroup: [{ label: 'Admin', icon: 'pi pi-cog' }], preview: 'admin-table', description: 'Bandeja de aprobación de justificaciones de inasistencia (Secundaria)' },
	{ route: '/intranet/admin/eventos-calendario', label: 'Eventos', icon: 'pi pi-calendar-plus', capability: 'EVENTOS_CALENDARIO_API_MANAGE', modulo: 'administrador', order: 3, soloParaRol: ADMIN_ROLES, group: { label: 'Comunicación', icon: 'pi pi-send' }, preview: 'admin-table', description: 'Gestionar eventos del calendario' },
	{ route: '/intranet/admin/notificaciones', label: 'Notificaciones', icon: 'pi pi-bell', capability: 'NOTIFICACIONES_API_SEND', modulo: 'administrador', order: 2, soloParaRol: ADMIN_ROLES, group: { label: 'Comunicación', icon: 'pi pi-send' }, preview: 'admin-notif', description: 'Enviar avisos a la comunidad' },
	{ route: '/intranet/admin/pagos', label: 'Panel de cobranza', icon: 'pi pi-chart-pie', capability: 'PAGOS_API_MANAGE', modulo: 'administrador', order: 1, soloParaRol: ADMIN_ROLES, group: { label: 'Pagos', icon: 'pi pi-wallet' }, preview: 'admin-table', description: 'Cuánto falta cobrar y cuántos alumnos están al día' },
	{ route: '/intranet/admin/pagos/deben', label: 'Quiénes deben', icon: 'pi pi-users', capability: 'PAGOS_API_MANAGE', modulo: 'administrador', order: 2, soloParaRol: ADMIN_ROLES, group: { label: 'Pagos', icon: 'pi pi-wallet' }, subgroup: [{ label: 'Cobrar', icon: 'pi pi-money-bill' }], preview: 'admin-table', description: 'Alumnos con cuotas vencidas a una fecha, con su deuda' },
	{ route: '/intranet/admin/pagos/registrar', label: 'Registrar pago', icon: 'pi pi-plus-circle', capability: 'PAGOS_API_MANAGE', modulo: 'administrador', order: 3, soloParaRol: ADMIN_ROLES, group: { label: 'Pagos', icon: 'pi pi-wallet' }, subgroup: [{ label: 'Cobrar', icon: 'pi pi-money-bill' }], preview: 'admin-table', description: 'Anotar un pago recibido, con reparto editable' },
	{ route: '/intranet/admin/pagos/estado-cuenta', label: 'Estado de cuenta', icon: 'pi pi-file', capability: 'PAGOS_API_MANAGE', modulo: 'administrador', order: 4, soloParaRol: ADMIN_ROLES, group: { label: 'Pagos', icon: 'pi pi-wallet' }, subgroup: [{ label: 'Cobrar', icon: 'pi pi-money-bill' }], preview: 'admin-table', description: 'Lo que debe y lo que pagó un alumno' },
	{ route: '/intranet/admin/pagos/meses-pagados', label: 'Meses pagados', icon: 'pi pi-table', capability: 'PAGOS_API_MANAGE', modulo: 'administrador', order: 5, soloParaRol: ADMIN_ROLES, group: { label: 'Pagos', icon: 'pi pi-wallet' }, subgroup: [{ label: 'Revisar', icon: 'pi pi-search' }], preview: 'admin-table', description: 'Qué cuotas pagó cada alumno de un salón, a hoy o a un corte' },
	{ route: '/intranet/admin/pagos/sin-dato', label: 'Cargos por confirmar', icon: 'pi pi-question-circle', capability: 'PAGOS_API_MANAGE', modulo: 'administrador', order: 6, soloParaRol: ADMIN_ROLES, group: { label: 'Pagos', icon: 'pi pi-wallet' }, subgroup: [{ label: 'Revisar', icon: 'pi pi-search' }], preview: 'admin-table', description: 'Cargos del arranque que no sabemos si se deben o ya se pagaron' },
	{ route: '/intranet/admin/pagos/consistencia', label: 'Matrícula y cargos', icon: 'pi pi-exclamation-triangle', capability: 'PAGOS_API_MANAGE', modulo: 'administrador', frequency: 'occasional', order: 7, soloParaRol: ADMIN_ROLES, group: { label: 'Pagos', icon: 'pi pi-wallet' }, subgroup: [{ label: 'Revisar', icon: 'pi pi-search' }], preview: 'admin-table', description: 'Matriculados sin cargos y cargos de alumnos que ya no están matriculados' },
	{ route: '/intranet/admin/pagos/configurar-anio', label: 'Configurar año', icon: 'pi pi-cog', capability: 'PAGOS_API_MANAGE', modulo: 'administrador', frequency: 'occasional', order: 8, soloParaRol: ADMIN_ROLES, group: { label: 'Pagos', icon: 'pi pi-wallet' }, subgroup: [{ label: 'Preparar el año', icon: 'pi pi-calendar' }], preview: 'admin-table', description: 'Parámetros, montos y cronograma del año, y la generación de sus cargos' },
	{ route: '/intranet/admin/pagos/importar', label: 'Importar desde Excel', icon: 'pi pi-upload', capability: 'PAGOS_API_MANAGE', modulo: 'administrador', frequency: 'occasional', order: 9, soloParaRol: ADMIN_ROLES, group: { label: 'Pagos', icon: 'pi pi-wallet' }, subgroup: [{ label: 'Preparar el año', icon: 'pi pi-calendar' }], preview: 'admin-table', description: 'Saldos, pagos anteriores y descuentos desde la plantilla de Excel' },
	{ route: '/intranet/admin/pagos/fichas', label: 'Fichas de inscripción', icon: 'pi pi-id-card', capability: 'PAGOS_API_MANAGE', modulo: 'administrador', frequency: 'occasional', order: 10, soloParaRol: ADMIN_ROLES, group: { label: 'Pagos', icon: 'pi pi-wallet' }, subgroup: [{ label: 'Preparar el año', icon: 'pi pi-calendar' }], preview: 'admin-table', description: 'Datos del postulante y su familia hasta promoverlo a estudiante' },
	{ route: '/intranet/admin/usuarios', label: 'Directorio', icon: 'pi pi-address-book', capability: 'USUARIOS_API_MANAGE', modulo: 'administrador', order: 1, soloParaRol: ADMIN_ROLES, exact: true, group: { label: 'Personas', icon: 'pi pi-users' }, preview: 'admin-table', description: 'Usuarios del sistema: estudiantes, profesores y personal; altas, datos y credenciales', aliases: ['Usuarios', 'Cuentas', 'Alumnos', 'Docentes', 'Personal'] },
	{ route: '/intranet/admin/usuarios/calidad', label: 'Calidad de datos', icon: 'pi pi-verified', capability: 'USUARIOS_API_MANAGE', modulo: 'administrador', order: 2, soloParaRol: ADMIN_ROLES, group: { label: 'Personas', icon: 'pi pi-users' }, preview: 'admin-table', description: 'Correos inválidos, estudiantes sin salón o sin apoderado y altas del mes' },
	{ route: '/intranet/admin/permisos', label: 'Resumen', icon: 'pi pi-th-large', capability: 'PERMISOS_ROL_API_MANAGE', modulo: 'administrador', order: 1, soloParaRol: ADMIN_ROLES, exact: true, group: { label: 'Permisos', icon: 'pi pi-lock' }, preview: 'hub-tiles', description: 'Resumen de permisos: roles, catálogo y usuarios' },
	{ route: '/intranet/admin/permisos/roles', label: 'Por Rol', icon: 'pi pi-id-card', capability: 'PERMISOS_ROL_API_MANAGE', modulo: 'administrador', order: 2, soloParaRol: ADMIN_ROLES, group: { label: 'Permisos', icon: 'pi pi-lock' }, preview: 'admin-table', description: 'Gestionar permisos por rol' },
	{ route: '/intranet/admin/permisos/catalogo', label: 'Catálogo', icon: 'pi pi-shield', capability: 'PERMISOS_ROL_API_MANAGE', modulo: 'administrador', frequency: 'occasional', order: 4, soloParaRol: ADMIN_ROLES, group: { label: 'Permisos', icon: 'pi pi-lock' }, preview: 'admin-table', description: 'Catálogo de capabilities del sistema' },
	{ route: '/intranet/admin/permisos/usuarios', label: 'Por Usuario', icon: 'pi pi-users', capability: 'PERMISOS_USUARIO_API_MANAGE', modulo: 'administrador', order: 3, soloParaRol: ADMIN_ROLES, group: { label: 'Permisos', icon: 'pi pi-lock' }, preview: 'admin-table', description: 'Gestionar permisos por usuario' },
	{ route: '/intranet/admin/ayuda/faq', label: 'FAQ', icon: 'pi pi-question-circle', capability: 'AYUDA_FAQ_API_MANAGE', modulo: 'administrador', order: 2, soloParaRol: ADMIN_ROLES, group: { label: 'Ayuda', icon: 'pi pi-question-circle' }, preview: 'admin-table', description: 'Administrar preguntas frecuentes y wizards del panel de ayuda' },
	{ route: '/intranet/admin/explicaciones', label: 'Modo informativo', icon: 'pi pi-info-circle', capability: 'EXPLICACIONES_API_MANAGE', modulo: 'administrador', frequency: 'occasional', order: 4, soloParaRol: ADMIN_ROLES, group: { label: 'Ayuda', icon: 'pi pi-question-circle' }, preview: 'admin-table', description: 'Administrar el contenido explicativo del modo informativo' },
	// Monitoreo — hub con 3 dominios (Correos/Incidencias/Seguridad, ver monitoreo-hub.catalog.ts).
	// "Resumen" es la landing del hub (tarjetas de los 3 dominios); cada dominio es un subgrupo
	// con sus páginas propias, para que el menú/búsqueda lleguen directo sin pasar por el hub.
	{ route: '/intranet/admin/monitoreo', label: 'Resumen', icon: 'pi pi-th-large', capability: 'MONITOREO_PAGE_VIEW', modulo: 'administrador', order: 1, soloParaRol: ADMIN_ROLES, group: { label: 'Monitoreo', icon: 'pi pi-chart-bar' }, preview: 'hub-tiles', description: 'Hub de monitoreo: correos, incidencias y seguridad' },
	{ route: '/intranet/admin/monitoreo/correos/bandeja', label: 'Bandeja', icon: 'pi pi-inbox', capability: 'EMAIL_OUTBOX_API_VIEW', modulo: 'administrador', order: 4, soloParaRol: ADMIN_ROLES, group: { label: 'Monitoreo', icon: 'pi pi-chart-bar' }, subgroup: [{ label: 'Correos', icon: 'pi pi-envelope' }], preview: 'admin-table', description: 'Trazabilidad completa del outbox: filtros por tipo, estado y rango — con HTML del cuerpo y exportación.' },
	{ route: '/intranet/admin/monitoreo/correos/dashboard', label: 'Dashboard del día', icon: 'pi pi-chart-bar', capability: 'EMAIL_OUTBOX_DASHBOARD_PAGE_VIEW', modulo: 'administrador', order: 5, soloParaRol: ADMIN_ROLES, featureFlag: 'emailOutboxDashboardDia', group: { label: 'Monitoreo', icon: 'pi pi-chart-bar' }, subgroup: [{ label: 'Correos', icon: 'pi pi-envelope' }], preview: 'admin-table', description: 'Métricas en vivo: throttle, sender stats, dominios receptores y mapa de envío.' },
	{ route: '/intranet/admin/monitoreo/correos/diagnostico', label: 'Diagnóstico', icon: 'pi pi-search', capability: 'EMAIL_OUTBOX_DIAGNOSTICO_PAGE_API_VIEW', modulo: 'administrador', order: 6, soloParaRol: ADMIN_ROLES, featureFlag: 'emailOutboxDiagnostico', group: { label: 'Monitoreo', icon: 'pi pi-chart-bar' }, subgroup: [{ label: 'Correos', icon: 'pi pi-envelope' }], preview: 'admin-table', description: 'Candidatos a blacklistear y dominios con tasa de fallo elevada.' },
	{ route: '/intranet/admin/monitoreo/correos/auditoria', label: 'Validación de datos', icon: 'pi pi-history', capability: 'AUDITORIA_CORREOS_API_VIEW', modulo: 'administrador', order: 7, soloParaRol: ADMIN_ROLES, featureFlag: 'auditoriaCorreos', group: { label: 'Monitoreo', icon: 'pi pi-chart-bar' }, subgroup: [{ label: 'Correos', icon: 'pi pi-envelope' }], preview: 'admin-table', description: 'Registros con correo inválido o ausente.' },
	{ route: '/intranet/admin/monitoreo/correos/blacklist', label: 'Blacklist', icon: 'pi pi-ban', capability: 'EMAIL_BLACKLIST_API_MANAGE', modulo: 'administrador', order: 8, soloParaRol: ADMIN_ROLES, featureFlag: 'emailBlacklistTab', group: { label: 'Monitoreo', icon: 'pi pi-chart-bar' }, subgroup: [{ label: 'Correos', icon: 'pi pi-envelope' }], preview: 'admin-table', description: 'Destinatarios bloqueados permanentemente, con motivo y fecha.' },
	{ route: '/intranet/admin/monitoreo/correos/quarantine', label: 'Cuarentena', icon: 'pi pi-clock', capability: 'EMAIL_QUARANTINE_API_MANAGE', modulo: 'administrador', order: 9, soloParaRol: ADMIN_ROLES, featureFlag: 'emailQuarantineTab', group: { label: 'Monitoreo', icon: 'pi pi-chart-bar' }, subgroup: [{ label: 'Correos', icon: 'pi pi-envelope' }], preview: 'admin-table', description: 'Pausas temporales con auto-release. Promueve a blacklist al 3.er hit.' },
	{ route: '/intranet/admin/monitoreo/correos/domain-pauses', label: 'Dominios pausados', icon: 'pi pi-pause', capability: 'EMAIL_DOMINIO_PAGE_VIEW', modulo: 'administrador', order: 10, soloParaRol: ADMIN_ROLES, featureFlag: 'emailDomainPausesTab', group: { label: 'Monitoreo', icon: 'pi pi-chart-bar' }, subgroup: [{ label: 'Correos', icon: 'pi pi-envelope' }], preview: 'admin-table', description: 'Dominios receptores pausados con timeout y auto-resume.' },
	{ route: '/intranet/admin/monitoreo/correos/defer-events', label: 'Eventos de retraso', icon: 'pi pi-replay', capability: 'EMAIL_DEFER_EVENTS_API_VIEW', modulo: 'administrador', order: 11, soloParaRol: ADMIN_ROLES, featureFlag: 'emailDeferEventsTab', group: { label: 'Monitoreo', icon: 'pi pi-chart-bar' }, subgroup: [{ label: 'Correos', icon: 'pi pi-envelope' }], preview: 'admin-table', description: 'Historial de retrasos y fallos de entrega por destinatario.' },
	{ route: '/intranet/admin/monitoreo/correos/mailersend', label: 'Emails MailerSend', icon: 'pi pi-send', capability: 'EMAIL_MAILERSEND_PAGE_API_VIEW', standalonePermission: true, modulo: 'administrador', order: 12, soloParaRol: ADMIN_ROLES, group: { label: 'Monitoreo', icon: 'pi pi-chart-bar' }, subgroup: [{ label: 'Correos', icon: 'pi pi-envelope' }], preview: 'admin-table', description: 'Actividad de MailerSend: en cola, rechazados, enviados y entregados.' },
	{ route: '/intranet/admin/monitoreo/incidencias/errores', label: 'Errores', icon: 'pi pi-exclamation-circle', capability: 'ERROR_LOGS_API_VIEW', modulo: 'administrador', order: 2, soloParaRol: ADMIN_ROLES, group: { label: 'Monitoreo', icon: 'pi pi-chart-bar' }, subgroup: [{ label: 'Incidencias', icon: 'pi pi-megaphone' }], preview: 'kanban', description: 'Bugs agrupados por fingerprint con kanban de estados (NUEVO → RESUELTO).' },
	{ route: '/intranet/admin/monitoreo/incidencias/reportes', label: 'Reportes de Usuarios', icon: 'pi pi-comment', capability: 'REPORTES_USUARIO_API_VIEW', modulo: 'administrador', order: 3, soloParaRol: ADMIN_ROLES, group: { label: 'Monitoreo', icon: 'pi pi-chart-bar' }, subgroup: [{ label: 'Incidencias', icon: 'pi pi-megaphone' }], preview: 'admin-table', description: 'Feedback manual: tipo, descripción y propuesta enviada por usuarios.' },
	{ route: '/intranet/admin/monitoreo/seguridad/rate-limit', label: 'Rate Limit', icon: 'pi pi-bolt', capability: 'RATE_LIMIT_EVENTS_API_VIEW', modulo: 'administrador', order: 13, soloParaRol: ADMIN_ROLES, featureFlag: 'rateLimitMonitoring', group: { label: 'Monitoreo', icon: 'pi pi-chart-bar' }, subgroup: [{ label: 'Seguridad', icon: 'pi pi-shield' }], preview: 'admin-table', description: 'Eventos 429 con policy, partition, top endpoints y top roles afectados.' },
	// Brief 444: grupo renombrado de "Monitoreo" a "Diagnóstico" — colisionaba de nombre con el ítem suelto "Monitoreo" de arriba.
	{ route: '/intranet/admin/sistema/runtime-health', label: 'Salud del runtime', icon: 'pi pi-server', capability: 'SISTEMA_RUNTIME_HEALTH_API_VIEW', modulo: 'administrador', order: 1, soloParaRol: ADMIN_ROLES, featureFlag: 'runtimeHealth', group: { label: 'Diagnóstico', icon: 'pi pi-chart-bar' }, preview: 'system-metrics', description: 'Snapshot del runtime ASP.NET (ThreadPool, Requests, BD, GC)' },
	{ route: '/intranet/admin/sistema/db-diagnostics', label: 'Diagnóstico de BD', icon: 'pi pi-database', capability: 'SISTEMA_DB_DIAGNOSTICS_API_VIEW', modulo: 'administrador', order: 2, soloParaRol: ADMIN_ROLES, featureFlag: 'dbDiagnostics', group: { label: 'Diagnóstico', icon: 'pi pi-chart-bar' }, preview: 'system-metrics', description: 'Uso de recursos, consultas costosas, bloqueos activos y almacenamiento del motor SQL' },
	{ route: '/intranet/admin/campus', label: 'Campus', icon: 'pi pi-map', capability: 'CAMPUS_API_MANAGE', modulo: 'administrador', order: 1, soloParaRol: ADMIN_ROLES, featureFlag: 'campusNavigation', group: { label: 'Herramientas', icon: 'pi pi-wrench' }, preview: 'campus-map', description: 'Navegar el campus virtual' },
	// xrepo-panel-ayuda-intranet F7b — gate por AYUDA_TICKET_API_MANAGE (capability propia del
	// dominio Ticket, distinta de INTRANET que gatea la sección pública `/intranet/ayuda`).
	// Rutas hijas reales que heredan la capability vía `data.permissionPath` (piloto de
	// `.claude/reference/route-permission-sharing.md`) — reemplaza el patrón previo de
	// `tab` por queryParam sobre una única ruta.
	{ route: '/intranet/admin/ayuda/tickets/bandeja', label: 'Bandeja de Tickets', icon: 'pi pi-inbox', capability: 'AYUDA_TICKET_API_MANAGE', modulo: 'administrador', order: 1, soloParaRol: ADMIN_ROLES, group: { label: 'Ayuda', icon: 'pi pi-question-circle' }, preview: 'admin-table', description: 'Gestionar tickets de soporte de los usuarios' },
	{ route: '/intranet/admin/ayuda/tickets/tipos', label: 'Tipos de Ticket', icon: 'pi pi-tags', capability: 'AYUDA_TICKET_API_MANAGE', modulo: 'administrador', frequency: 'occasional', order: 3, soloParaRol: ADMIN_ROLES, group: { label: 'Ayuda', icon: 'pi pi-question-circle' }, preview: 'admin-table', description: 'Administrar el catálogo de tipos de problema' },
	{ route: '/intranet/ctest-k6', label: 'Prueba k6', icon: 'pi pi-bolt', capability: 'HERRAMIENTAS_TEST_PAGE_VIEW', modulo: 'administrador', frequency: 'occasional', order: 2, soloParaRol: ADMIN_ROLES, featureFlag: 'ctestK6', group: { label: 'Herramientas', icon: 'pi pi-wrench' }, preview: 'load-test', description: 'Herramienta de testing de carga' },
	// Compartido (duplicado, ver §1 brief 444) — capability sin dueño de rol fijo
	{ route: '/intranet/asistencia', label: 'Asistencia diaria', icon: 'pi pi-check-square', capability: 'ASISTENCIA', modulo: 'administrador', order: 1, soloParaRol: ADMIN_ROLES, group: { label: 'Asistencia', icon: 'pi pi-clock' }, preview: 'attendance', description: 'Control de asistencia diaria' },
	{ route: '/intranet/calendario', label: 'Calendario', icon: 'pi pi-calendar', capability: 'CALENDARIO_PAGE_USE', modulo: 'administrador', order: 1, soloParaRol: ADMIN_ROLES, featureFlag: 'calendario', group: { label: 'Comunicación', icon: 'pi pi-send' }, preview: 'calendar', description: 'Calendario de eventos y actividades' },
	{ route: '/intranet/videoconferencias', label: 'Videoconferencias', icon: 'pi pi-video', capability: 'VIDEOCONFERENCIAS_PAGE_USE', modulo: 'administrador', order: 4, soloParaRol: ADMIN_ROLES, featureFlag: 'videoconferencias', group: { label: 'Académico', icon: 'pi pi-graduation-cap' }, preview: 'video-call', description: 'Salas de videoconferencia' },

	// --- Apoderado (nuevo, brief 444 — derivado de quick-access.config.ts) ---
	// soloParaRol: ['Apoderado'] en todos — estos items reutilizan capabilities ADMIN_*/ASISTENCIA/CALENDARIO
	// que también tiene el cluster administrador; sin la restricción, Apoderado dispararía 'administrador' también.
	{ route: '/intranet/admin/cursos', label: 'Cursos', icon: 'pi pi-book', capability: 'CURSOS_PAGE_VIEW', modulo: 'apoderado', order: 5, soloParaRol: ['Apoderado'], preview: 'admin-table', description: 'Ver los cursos disponibles' },
	{ route: '/intranet/admin/horarios', label: 'Horarios', icon: 'pi pi-calendar', capability: 'HORARIOS_PAGE_VIEW', modulo: 'apoderado', order: 4, soloParaRol: ['Apoderado'], preview: 'admin-schedule', description: 'Consultar horario de clases' },
	{ route: '/intranet/admin/notificaciones', label: 'Notificaciones', icon: 'pi pi-bell', capability: 'NOTIFICACIONES_API_SEND', modulo: 'apoderado', order: 3, soloParaRol: ['Apoderado'], preview: 'admin-notif', description: 'Avisos del colegio' },
	{ route: '/intranet/asistencia', label: 'Asistencia diaria', icon: 'pi pi-check-square', capability: 'ASISTENCIA', modulo: 'apoderado', order: 1, soloParaRol: ['Apoderado'], preview: 'attendance', description: 'Revisar asistencia de tu hijo(a)' },
	{ route: '/intranet/calendario', label: 'Calendario', icon: 'pi pi-calendar', capability: 'CALENDARIO_PAGE_USE', modulo: 'apoderado', order: 2, soloParaRol: ['Apoderado'], featureFlag: 'calendario', preview: 'calendar', description: 'Calendario de eventos y actividades' },
];
// #endregion

/**
 * Override de label por rol para ítems compartidos entre roles con responsabilidades distintas
 * (ej. "Gestión" de asistencia significa cosas distintas para Asistente/Coordinador/Promotor).
 * Keyed por label base (no por capability): varios MenuItemDef pueden compartir `capability`
 * (ej. "Gestión" y "Reportes" comparten `ASISTENCIA_ADMIN_PAGE_VIEW`) y necesitan overrides
 * independientes — keyear por capability les pisaría el mismo texto a ambos (brief 466).
 * Solo cubre los casos detectados en las auditorías 417-F6 y 466; roles/ítems no listados usan el label base.
 */
const LABEL_OVERRIDE_POR_ROL: Partial<Record<string, Partial<Record<UserRole, string>>>> = {
	'Editar registros': {
		'Asistente Administrativo': 'Editar registros (secretaría)',
		'Coordinador Académico': 'Editar registros (académica)',
	},
	Reportes: {
		'Asistente Administrativo': 'Reportes (secretaría)',
		'Coordinador Académico': 'Reportes (académica)',
	},
};

/**
 * Resuelve el label a mostrar para un `MenuItemDef` según el rol activo, aplicando
 * `LABEL_OVERRIDE_POR_ROL` si corresponde. Fuente única para el menú (`buildModuloMenus`)
 * y el breadcrumb (`findMenuItemDefByUrl` + este helper) — evita que el breadcrumb muestre
 * el label crudo mientras el menú ya muestra el override (brief 466).
 */
export function resolveMenuItemLabel(item: Pick<MenuItemDef, 'label'>, rol?: UserRole): string {
	const override = rol && LABEL_OVERRIDE_POR_ROL[item.label]?.[rol];
	return override ?? item.label;
}

// #region Builder
/**
 * `badgesByRoute` — conteos de actividad no vista (ej. Foro no leído, brief 542/P98 F4) a
 * inyectar en el leaf de esa `route`. Vive fuera de `MenuItemDef` porque no es declarativo
 * (cambia en runtime), a diferencia del resto del árbol.
 */
export function buildModuloMenus(
	userCapabilities: Set<string>,
	rol?: UserRole,
	badgesByRoute?: Record<string, number>,
	routeAccess?: MenuRouteAccess,
): ModuloMenu[] {
	const permittedItems = filterMenuItems(MENU_ITEMS, { userCapabilities, rol, routeAccess }).map((item) => ({
		...item,
		label: resolveMenuItemLabel(item, rol),
	}));

	const itemsByModulo = new Map<ModuloId, MenuItemDef[]>();
	for (const item of permittedItems) {
		const list = itemsByModulo.get(item.modulo) ?? [];
		list.push(item);
		itemsByModulo.set(item.modulo, list);
	}

	const result: ModuloMenu[] = [];
	const sortedModulos = Object.values(MODULOS).sort((a, b) => a.orden - b.orden);

	for (const modulo of sortedModulos) {
		const items = itemsByModulo.get(modulo.id);
		if (!items || items.length === 0) continue;

		result.push({
			id: modulo.id,
			label: modulo.label,
			icon: modulo.icon,
			items: hubItems(items, modulo.id, badgesByRoute, rol),
			searchItems: groupItems(items, modulo.id, badgesByRoute, rol),
		});
	}

	return result;
}

/**
 * `true` si los `queryParams` declarados en `item` (ej. `{ tab: 'reportes' }`) matchean los
 * de la URL activa. Un item sin `queryParams` no discrimina por query string — matchea
 * cualquier query (comportamiento previo, preservado para items sin tabs).
 */
function queryParamsMatchUrl(item: MenuItemDef, searchParams: URLSearchParams): boolean {
	if (!item.queryParams) return true;
	return Object.entries(item.queryParams).every(([key, value]) => searchParams.get(key) === value);
}

/**
 * Dado un URL, encuentra el `MenuItemDef` cuyo `route` matchea (el más específico/largo).
 * Fuente única para el breadcrumb de "sección activa" (brief 428, P84 F6) — evita que cada
 * pantalla arme su propio indicador de ubicación.
 *
 * `moduloId`, si se pasa, prioriza el duplicado que vive en ese módulo (brief 444: items
 * compartidos como Calendario/Asistencia diaria tienen un `MenuItemDef` por módulo con el
 * mismo `route` — sin esto, siempre se resolvería el primero declarado en `MENU_ITEMS`,
 * independientemente del módulo activo del usuario).
 *
 * Brief 512 — páginas con tabs por queryParam declaraban VARIOS `MenuItemDef` con el MISMO
 * `route` y distinto `queryParams.tab`; matchear solo por `route` (longitud) dejaba el
 * desempate en "el primero declarado" sin importar el `?tab=` real de la URL. Desde B1/D
 * (piloto en `admin/ayuda/tickets`, luego `admin/asistencias`) ambos módulos usan rutas hijas
 * reales en vez de queryParams, así que el desempate por `route` alcanza — el fallback de
 * `queryParams` queda para cualquier página que aún use el patrón viejo.
 */
export function findMenuItemDefByUrl(url: string, moduloId?: ModuloId): MenuItemDef | undefined {
	const [path, queryString] = url.split('?');
	const searchParams = new URLSearchParams(queryString ?? '');

	/** `true` si `candidate` debe reemplazar a `current` como mejor match. */
	const isBetterMatch = (candidate: MenuItemDef, current?: MenuItemDef): boolean => {
		if (!current) return true;
		if (candidate.route.length !== current.route.length) return candidate.route.length > current.route.length;
		const candidateMatchesQuery = queryParamsMatchUrl(candidate, searchParams);
		const currentMatchesQuery = queryParamsMatchUrl(current, searchParams);
		return candidateMatchesQuery && !currentMatchesQuery;
	};

	let best: MenuItemDef | undefined;
	let bestSameModulo: MenuItemDef | undefined;
	for (const item of MENU_ITEMS) {
		if (!item.route || !path.startsWith(item.route)) continue;
		if (isBetterMatch(item, best)) best = item;
		if (moduloId && item.modulo === moduloId && isBetterMatch(item, bestSameModulo)) bestSameModulo = item;
	}
	return bestSameModulo ?? best;
}

/** Busca recursivamente (a cualquier profundidad de `children`) un item cuya route matchee la URL. */
function treeHasMatch(items: NavMenuItem[], url: string): boolean {
	return items.some(
		(item) => (item.route && url.startsWith(item.route)) || (item.children && treeHasMatch(item.children, url)),
	);
}

/** Dado un URL, detecta a qué módulo pertenece. Retorna 'inicio' si no hay match. */
export function detectModuloFromUrl(url: string, modulos: ModuloMenu[]): ModuloId {
	for (const modulo of modulos) {
		if (modulo.id === 'inicio') continue;
		if (treeHasMatch(modulo.items, url) || treeHasMatch(modulo.searchItems, url)) return modulo.id;
	}
	return 'inicio';
}

/** Convierte ModuloMenu[] a NavMenuItem[] con children agrupados (para mobile menu). */
export function modulosToNavItems(modulos: ModuloMenu[]): NavMenuItem[] {
	const result: NavMenuItem[] = [];
	for (const modulo of modulos) {
		if (modulo.id === 'inicio') {
			for (const item of modulo.items) {
				result.push(item);
			}
		} else {
			result.push({
				label: modulo.label,
				icon: modulo.icon,
				children: modulo.items,
			});
		}
	}
	return result;
}

// #endregion
