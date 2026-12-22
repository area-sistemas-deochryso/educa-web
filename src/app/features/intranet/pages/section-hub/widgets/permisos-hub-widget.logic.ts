import type { CapabilityCatalogItem, RolCapabilityMatrixRow } from '@core/services';
import { formatCantidad } from '@shared/utils';

import { buildStats } from '../../admin/permisos-hub/permisos-hub.summary';

export type PermisosKpiTone = 'danger' | 'warn' | 'success' | 'neutral';

export interface PermisosKpi {
	id: 'roles-configurados' | 'celdas-sin-acceso' | 'sin-descripcion';
	titulo: string;
	valor: string;
	subtitulo: string;
	tone: PermisosKpiTone;
}

export interface PermisosAtencion {
	id: 'roles-sin-capabilities' | 'modulos-sin-rol' | 'sin-descripcion';
	texto: string;
	ruta: string;
}

export interface PermisosWidgetSummary {
	kpis: PermisosKpi[];
	atencion: PermisosAtencion[];
}

const ROLES_ROUTE = '/intranet/admin/permisos/roles';
const CATALOGO_ROUTE = '/intranet/admin/permisos/catalogo';

/** Capabilities del catálogo sin texto en «descripción» (en blanco cuenta como sin descripción). */
export function countSinDescripcion(catalog: readonly CapabilityCatalogItem[]): number {
	return catalog.filter((c) => !c.descripcion?.trim()).length;
}

function plural(n: number, one: string, many: string): string {
	return `${formatCantidad(n)} ${n === 1 ? one : many}`;
}

export function buildPermisosWidgetSummary(
	catalog: readonly CapabilityCatalogItem[],
	matrix: readonly RolCapabilityMatrixRow[],
): PermisosWidgetSummary {
	const stats = buildStats(catalog, matrix);
	const sinDescripcion = countSinDescripcion(catalog);
	const configurados = stats.roles - stats.rolesSinCapabilities.length;

	const kpis: PermisosKpi[] = [
		{
			id: 'roles-configurados',
			titulo: 'Roles configurados',
			valor: formatCantidad(configurados),
			subtitulo: `de ${formatCantidad(stats.roles)} con alguna capability`,
			tone: stats.roles === 0 ? 'neutral' : stats.rolesSinCapabilities.length > 0 ? 'warn' : 'success',
		},
		{
			id: 'celdas-sin-acceso',
			titulo: 'Celdas sin acceso',
			valor: formatCantidad(stats.celdasSinAcceso),
			subtitulo: 'combinaciones rol-módulo sin capabilities',
			tone: 'neutral',
		},
		{
			id: 'sin-descripcion',
			titulo: 'Sin descripción',
			valor: formatCantidad(sinDescripcion),
			subtitulo: `de ${formatCantidad(stats.capabilities)} capabilities`,
			tone: sinDescripcion > 0 ? 'warn' : 'success',
		},
	];

	const atencion: PermisosAtencion[] = [];
	if (stats.rolesSinCapabilities.length > 0) {
		atencion.push({
			id: 'roles-sin-capabilities',
			texto: `${plural(stats.rolesSinCapabilities.length, 'rol sin acceso configurado', 'roles sin acceso configurado')}: ${stats.rolesSinCapabilities.slice(0, 3).join(', ')}`,
			ruta: ROLES_ROUTE,
		});
	}
	if (stats.modulosSinRol.length > 0) {
		atencion.push({
			id: 'modulos-sin-rol',
			texto: plural(stats.modulosSinRol.length, 'módulo sin ningún rol con acceso', 'módulos sin ningún rol con acceso'),
			ruta: ROLES_ROUTE,
		});
	}
	if (sinDescripcion > 0) {
		atencion.push({
			id: 'sin-descripcion',
			texto: plural(sinDescripcion, 'capability sin descripción', 'capabilities sin descripción'),
			ruta: CATALOGO_ROUTE,
		});
	}
	return { kpis, atencion };
}
