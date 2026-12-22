import type { FeatureFlagKey } from '@core/services/feature-flags';
import { buildHubRoute } from '@intranet-shared/config/intranet-menu-hubs';
import type { UserRole } from '@core/services/auth';

// #region Tipos
/** Claves de los bloques del inicio administrativo (cada una es un widget con KPIs y «Requiere atención»). */
export type AdminBlockKey = 'pagos' | 'asistencia' | 'academico' | 'comunicacion' | 'ayuda' | 'monitoreo' | 'diagnostico' | 'permisos' | 'personas';

/** Una fuente de acceso: el bloque se muestra si el usuario tiene AL MENOS una (con su feature flag encendido). */
export interface AdminBlockSource {
	capability: string;
	featureFlag?: FeatureFlagKey;
}

export interface AdminBlockDef {
	key: AdminBlockKey;
	title: string;
	icon: string;
	/** Hub genérico del grupo (`Ver todo`). */
	hubRoute: string;
	/** Misma capability y flag que las páginas del grupo en `MENU_ITEMS`. */
	sources: readonly AdminBlockSource[];
}

export interface ResolvedAdminBlock extends AdminBlockDef {
	/** El primero ocupa todo el ancho. */
	primary: boolean;
}
// #endregion

// #region Catálogo de bloques (capabilities espejo de los items del menú)
const hub = (label: string): string => buildHubRoute('administrador', label);

export const ADMIN_BLOCKS: Readonly<Record<AdminBlockKey, AdminBlockDef>> = {
	personas: {
		key: 'personas',
		title: 'Personas',
		icon: 'pi pi-users',
		hubRoute: hub('Personas'),
		sources: [{ capability: 'USUARIOS_API_MANAGE' }],
	},
	pagos: {
		key: 'pagos',
		title: 'Pagos',
		icon: 'pi pi-wallet',
		hubRoute: hub('Pagos'),
		sources: [{ capability: 'PAGOS_API_MANAGE' }],
	},
	asistencia: {
		key: 'asistencia',
		title: 'Asistencia',
		icon: 'pi pi-clock',
		hubRoute: hub('Asistencia'),
		sources: [
			{ capability: 'ASISTENCIA_ADMIN_PAGE_VIEW' },
			{ capability: 'JUSTIFICACION_ASISTENCIA_API_APPROVE' },
			{ capability: 'PERMISOS_SALUD_PAGE_VIEW' },
		],
	},
	academico: {
		key: 'academico',
		title: 'Académico',
		icon: 'pi pi-graduation-cap',
		hubRoute: hub('Académico'),
		sources: [
			{ capability: 'CURSOS_PAGE_VIEW' },
			{ capability: 'SALONES_PAGE_VIEW' },
			{ capability: 'HORARIOS_PAGE_VIEW' },
			{ capability: 'RENDIMIENTO_ADMIN_PAGE_VIEW' },
		],
	},
	comunicacion: {
		key: 'comunicacion',
		title: 'Comunicación',
		icon: 'pi pi-send',
		hubRoute: hub('Comunicación'),
		sources: [
			{ capability: 'EVENTOS_CALENDARIO_API_MANAGE' },
			{ capability: 'NOTIFICACIONES_API_SEND' },
			{ capability: 'CALENDARIO_PAGE_USE', featureFlag: 'calendario' },
		],
	},
	ayuda: {
		key: 'ayuda',
		title: 'Ayuda',
		icon: 'pi pi-question-circle',
		hubRoute: hub('Ayuda'),
		sources: [{ capability: 'AYUDA_TICKET_API_MANAGE' }],
	},
	monitoreo: {
		key: 'monitoreo',
		title: 'Monitoreo',
		icon: 'pi pi-chart-bar',
		hubRoute: hub('Monitoreo'),
		sources: [{ capability: 'MONITOREO_PAGE_VIEW' }],
	},
	diagnostico: {
		key: 'diagnostico',
		title: 'Diagnóstico',
		icon: 'pi pi-heart',
		hubRoute: hub('Diagnóstico'),
		sources: [
			{ capability: 'SISTEMA_DB_DIAGNOSTICS_API_VIEW', featureFlag: 'dbDiagnostics' },
			{ capability: 'SISTEMA_RUNTIME_HEALTH_API_VIEW', featureFlag: 'runtimeHealth' },
		],
	},
	permisos: {
		key: 'permisos',
		title: 'Permisos',
		icon: 'pi pi-lock',
		hubRoute: hub('Permisos'),
		sources: [
			{ capability: 'PERMISOS_ROL_API_MANAGE' },
			{ capability: 'PERMISOS_USUARIO_API_MANAGE' },
			{ capability: 'USUARIOS_API_MANAGE' },
		],
	},
};
// #endregion

// #region Prioridades por rol (SSOT): orden de los bloques; Pagos y Asistencia siempre primero salvo Coordinador/Promotor
export const ADMIN_HOME_PRIORITIES: Readonly<Record<string, readonly AdminBlockKey[]>> = {
	Administrador: ['pagos', 'asistencia', 'personas', 'monitoreo', 'diagnostico', 'permisos', 'ayuda'],
	Director: ['pagos', 'asistencia', 'academico', 'comunicacion', 'personas', 'ayuda'],
	'Coordinador Académico': ['asistencia', 'academico', 'comunicacion', 'personas', 'ayuda', 'pagos'],
	'Asistente Administrativo': ['pagos', 'asistencia', 'ayuda', 'comunicacion', 'personas'],
	Promotor: ['pagos', 'comunicacion', 'personas', 'asistencia', 'ayuda'],
};
// #endregion

// #region Resolución
export interface AdminBlockAccess {
	hasCapability: (capability: string) => boolean;
	isFlagEnabled: (flag: FeatureFlagKey) => boolean;
}

function canSee(def: AdminBlockDef, access: AdminBlockAccess): boolean {
	return def.sources.some(
		(source) => (!source.featureFlag || access.isFlagEnabled(source.featureFlag)) && access.hasCapability(source.capability),
	);
}

/** Bloques del rol en su orden de prioridad, sin los que el usuario no puede ver; el primero queda como primario. */
export function resolveAdminBlocks(rol: UserRole | string | null | undefined, access: AdminBlockAccess): ResolvedAdminBlock[] {
	const keys = (rol && ADMIN_HOME_PRIORITIES[rol]) || [];
	return keys
		.map((key) => ADMIN_BLOCKS[key])
		.filter((def) => canSee(def, access))
		.map((def, index) => ({ ...def, primary: index === 0 }));
}
// #endregion
