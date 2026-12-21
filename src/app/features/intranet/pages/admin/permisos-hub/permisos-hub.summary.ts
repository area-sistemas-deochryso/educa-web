// #region Imports
import type { CapabilityCatalogItem, RolCapabilityMatrixRow } from '@core/services';
import type { ConclusionTone } from '@shared/components';
// #endregion

// #region Tipos
export interface PermisosStats {
	roles: number;
	capabilities: number;
	modulos: number;
	/** Nombres de los roles sin ninguna capability asignada. */
	rolesSinCapabilities: string[];
}

export interface PermisosConclusion {
	tone: ConclusionTone;
	conclusion: string;
	explanation: string | null;
	/** Sección donde se resuelve lo pendiente; `null` si no hay nada que resolver. */
	actionSection: 'roles' | null;
}
// #endregion

// #region Derivación
export function buildStats(
	catalog: readonly CapabilityCatalogItem[],
	matrix: readonly RolCapabilityMatrixRow[],
): PermisosStats {
	return {
		roles: matrix.length,
		capabilities: catalog.length,
		modulos: new Set(catalog.map((c) => c.modulo)).size,
		rolesSinCapabilities: matrix.filter((r) => r.capabilityIds.length === 0).map((r) => r.rolNombre),
	};
}

function plural(n: number, one: string, many: string): string {
	return `${n} ${n === 1 ? one : many}`;
}

/** `stats = null` = el dato no cargó: nunca se presenta como «en orden» (INV-S07). */
export function buildConclusion(stats: PermisosStats | null, loading: boolean): PermisosConclusion {
	if (loading) {
		return { tone: 'unknown', conclusion: 'Cargando permisos…', explanation: null, actionSection: null };
	}
	if (!stats) {
		return {
			tone: 'unknown',
			conclusion: 'No se pudieron cargar los permisos',
			explanation: 'Actualiza para reintentar.',
			actionSection: null,
		};
	}

	const sin = stats.rolesSinCapabilities;
	if (sin.length > 0) {
		const shown = sin.slice(0, 3).join(', ');
		const rest = sin.length > 3 ? ` y ${sin.length - 3} más` : '';
		return {
			tone: 'warn',
			conclusion: plural(sin.length, 'rol sin capabilities', 'roles sin capabilities'),
			explanation: `${shown}${rest}: sus usuarios no podrán abrir ninguna página.`,
			actionSection: 'roles',
		};
	}

	return {
		tone: 'ok',
		conclusion: plural(stats.roles, 'rol con acceso configurado', 'roles con acceso configurado'),
		explanation: `${plural(stats.capabilities, 'capability', 'capabilities')} en ${plural(stats.modulos, 'módulo', 'módulos')} del catálogo.`,
		actionSection: null,
	};
}
// #endregion
