// #region Imports
import type { CapabilityCatalogItem, RolCapabilityMatrixRow } from '@core/services';
import type { ConclusionTone } from '@shared/components';

import { buildPermisosMatrix, countCeldasSinAcceso, modulosSinRol } from './permisos-matrix';
// #endregion

// #region Tipos
export interface PermisosStats {
	roles: number;
	capabilities: number;
	modulos: number;
	/** Nombres de los roles sin ninguna capability asignada. */
	rolesSinCapabilities: string[];
	/** Módulos del catálogo en los que ningún rol tiene acceso. */
	modulosSinRol: string[];
	/** Celdas rol x módulo sin ninguna capability. */
	celdasSinAcceso: number;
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
	const cross = buildPermisosMatrix(catalog, matrix);
	return {
		roles: matrix.length,
		capabilities: catalog.length,
		modulos: cross.modulos.length,
		rolesSinCapabilities: matrix.filter((r) => r.capabilityIds.length === 0).map((r) => r.rolNombre),
		modulosSinRol: modulosSinRol(cross),
		celdasSinAcceso: countCeldasSinAcceso(cross),
	};
}

function listed(names: string[]): string {
	const shown = names.slice(0, 3).join(', ');
	return names.length > 3 ? `${shown} y ${names.length - 3} más` : shown;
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
		return {
			tone: 'warn',
			conclusion: plural(sin.length, 'rol sin capabilities', 'roles sin capabilities'),
			explanation: `${listed(sin)}: sus usuarios no podrán abrir ninguna página.`,
			actionSection: 'roles',
		};
	}

	const huerfanos = stats.modulosSinRol;
	if (huerfanos.length > 0) {
		return {
			tone: 'warn',
			conclusion: plural(huerfanos.length, 'módulo sin ningún rol con acceso', 'módulos sin ningún rol con acceso'),
			explanation: `${listed(huerfanos)}: nadie podrá usar sus capabilities hasta asignarlas a un rol.`,
			actionSection: 'roles',
		};
	}

	const sinAcceso =
		stats.celdasSinAcceso > 0
			? ` ${plural(stats.celdasSinAcceso, 'combinación rol-módulo sin acceso', 'combinaciones rol-módulo sin acceso')}.`
			: '';
	return {
		tone: 'ok',
		conclusion: plural(stats.roles, 'rol con acceso configurado', 'roles con acceso configurado'),
		explanation: `${plural(stats.capabilities, 'capability', 'capabilities')} en ${plural(stats.modulos, 'módulo', 'módulos')} del catálogo.${sinAcceso}`,
		actionSection: null,
	};
}
// #endregion
