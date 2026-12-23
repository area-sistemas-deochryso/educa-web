import type { CapabilityCatalogItem, RolCapabilityMatrixRow } from '@core/services';
import { formatCantidad } from '@shared/utils';

import { buildPermisosMatrix, type MatrixCellState } from '../../admin/permisos-hub/permisos-matrix';
import { buildStats } from '../../admin/permisos-hub/permisos-hub.summary';
import type { ChartDatum } from './charts';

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

export interface HeatmapCell {
	state: MatrixCellState;
	/** Texto accesible de la celda: «Rol, Módulo: acceso completo». */
	label: string;
}

export interface HeatmapRow {
	rolNombre: string;
	cells: HeatmapCell[];
}

export interface PermisosHeatmap {
	modulos: string[];
	rows: HeatmapRow[];
	hiddenRoles: number;
	hiddenModulos: number;
	ariaLabel: string;
}

export interface PermisosProgress {
	value: number;
	goal: number;
}

export interface PermisosCharts {
	/** Roles con / sin capabilities; `null` si no hay roles. */
	donut: ChartDatum[] | null;
	donutTotal: number;
	/** Cruce rol x módulo (recortado); `null` si no hay roles o módulos. */
	heatmap: PermisosHeatmap | null;
	/** Capabilities con descripción sobre el total; `null` si el catálogo está vacío. */
	progress: PermisosProgress | null;
}

export interface PermisosWidgetSummary {
	kpis: PermisosKpi[];
	atencion: PermisosAtencion[];
	charts: PermisosCharts;
}

export const HEATMAP_MAX_ROLES = 8;
export const HEATMAP_MAX_MODULOS = 10;

export const HEATMAP_STATE_TEXT: Readonly<Record<MatrixCellState, string>> = {
	full: 'acceso completo',
	partial: 'acceso parcial',
	none: 'sin acceso',
};

const ROLES_ROUTE = '/intranet/admin/permisos/roles';
const CATALOGO_ROUTE = '/intranet/admin/permisos/catalogo';

/** Capabilities del catálogo sin texto en «descripción» (en blanco cuenta como sin descripción). */
export function countSinDescripcion(catalog: readonly CapabilityCatalogItem[]): number {
	return catalog.filter((c) => !c.descripcion?.trim()).length;
}

function plural(n: number, one: string, many: string): string {
	return `${formatCantidad(n)} ${n === 1 ? one : many}`;
}

export function buildPermisosCharts(
	catalog: readonly CapabilityCatalogItem[],
	matrix: readonly RolCapabilityMatrixRow[],
): PermisosCharts {
	const roles = matrix.length;
	const sinCaps = matrix.filter((r) => r.capabilityIds.length === 0).length;
	const donut: ChartDatum[] | null =
		roles === 0
			? null
			: (
					[
						{ label: 'Con capabilities', value: roles - sinCaps, tone: 'success' },
						{ label: 'Sin capabilities', value: sinCaps, tone: 'warn' },
					] satisfies ChartDatum[]
				).filter((d) => d.value > 0);

	const cross = buildPermisosMatrix(catalog, matrix);
	let heatmap: PermisosHeatmap | null = null;
	if (cross.rows.length > 0 && cross.modulos.length > 0) {
		const modulos = cross.modulos.slice(0, HEATMAP_MAX_MODULOS);
		const rows = cross.rows.slice(0, HEATMAP_MAX_ROLES).map(
			(r): HeatmapRow => ({
				rolNombre: r.rolNombre,
				cells: r.cells.slice(0, modulos.length).map((c) => ({
					state: c.state,
					label: `${r.rolNombre}, ${c.modulo}: ${HEATMAP_STATE_TEXT[c.state]} (${c.granted} de ${c.total})`,
				})),
			}),
		);
		const hiddenRoles = cross.rows.length - rows.length;
		const hiddenModulos = cross.modulos.length - modulos.length;
		const sinAcceso = rows.reduce((n, r) => n + r.cells.filter((c) => c.state === 'none').length, 0);
		heatmap = {
			modulos,
			rows,
			hiddenRoles,
			hiddenModulos,
			ariaLabel: `Mapa de acceso de ${rows.length} roles por ${modulos.length} módulos: ${sinAcceso} combinaciones sin acceso.`,
		};
	}

	const conDescripcion = catalog.length - countSinDescripcion(catalog);
	return {
		donut,
		donutTotal: roles,
		heatmap,
		progress: catalog.length === 0 ? null : { value: conDescripcion, goal: catalog.length },
	};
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
	return { kpis, atencion, charts: buildPermisosCharts(catalog, matrix) };
}
