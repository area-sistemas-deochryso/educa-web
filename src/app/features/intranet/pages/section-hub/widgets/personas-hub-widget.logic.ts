import { formatCantidad } from '@shared/utils';
import type { ChartDatum } from './charts';
import type { UsuariosEstadisticas } from '../../admin/users/models';

export type PersonasKpiTone = 'danger' | 'warn' | 'success' | 'neutral';

export interface PersonasKpi {
	id: 'total' | 'activos' | 'inactivos';
	titulo: string;
	valor: string;
	subtitulo: string;
	tone: PersonasKpiTone;
}

export interface PersonasAtencion {
	id: 'correos' | 'sin-correo-apoderado';
	texto: string;
	ruta: string;
	queryParams?: Record<string, string>;
}

export interface PersonasCharts {
	/** Personas por rol (estudiantes, profesores, personal); `null` si no hay ninguna. */
	donut: ChartDatum[] | null;
	donutTotal: number;
	/** Problemas de calidad detectados; `null` si no hay fuente de calidad disponible. */
	calidad: ChartDatum[] | null;
}

export interface PersonasWidgetSummary {
	kpis: PersonasKpi[];
	atencion: PersonasAtencion[];
	charts: PersonasCharts;
}

/** Datos crudos del widget; `null` = esa consulta falló y se omite lo que depende de ella. */
export interface PersonasWidgetSources {
	stats: UsuariosEstadisticas | null;
	sinCorreoApoderado: number | null;
	correosConFallo: number | null;
}

export const CALIDAD_HUB_ROUTE = '/intranet/admin/usuarios/calidad';

const plural = (n: number, one: string, many: string): string => `${formatCantidad(n)} ${n === 1 ? one : many}`;

/** Personal administrativo: todos los roles del directorio que no son estudiante ni profesor. */
export function personalAdministrativo(stats: UsuariosEstadisticas): number {
	return stats.totalDirectores + stats.totalAsistentesAdministrativos + stats.totalPromotores + stats.totalCoordinadoresAcademicos;
}

export function buildPersonasKpis(stats: UsuariosEstadisticas | null): PersonasKpi[] {
	if (!stats) return [];
	return [
		{ id: 'total', titulo: 'Personas', valor: formatCantidad(stats.totalUsuarios), subtitulo: 'en el directorio', tone: 'neutral' },
		{ id: 'activos', titulo: 'Activas', valor: formatCantidad(stats.usuariosActivos), subtitulo: 'con acceso a la intranet', tone: 'success' },
		{
			id: 'inactivos',
			titulo: 'Inactivas',
			valor: formatCantidad(stats.usuariosInactivos),
			subtitulo: 'sin acceso',
			tone: stats.usuariosInactivos > 0 ? 'warn' : 'neutral',
		},
	];
}

export function buildPersonasDonut(stats: UsuariosEstadisticas | null): { donut: ChartDatum[] | null; total: number } {
	if (!stats) return { donut: null, total: 0 };
	const donut: ChartDatum[] = [
		{ label: 'Estudiantes', value: stats.totalEstudiantes, tone: 'info' },
		{ label: 'Profesores', value: stats.totalProfesores, tone: 'success' },
		{ label: 'Personal', value: personalAdministrativo(stats), tone: 'neutral' },
	];
	const total = donut.reduce((sum, d) => sum + d.value, 0);
	return total > 0 ? { donut, total } : { donut: null, total: 0 };
}

export function buildCalidadBars(sources: PersonasWidgetSources): ChartDatum[] | null {
	const bars: ChartDatum[] = [];
	if (sources.correosConFallo !== null) bars.push({ label: 'Correos con fallo', value: sources.correosConFallo, tone: sources.correosConFallo > 0 ? 'danger' : 'success' });
	if (sources.sinCorreoApoderado !== null) {
		bars.push({ label: 'Sin correo de apoderado', value: sources.sinCorreoApoderado, tone: sources.sinCorreoApoderado > 0 ? 'warn' : 'success' });
	}
	return bars.length ? bars : null;
}

export function buildPersonasAtencion(sources: PersonasWidgetSources): PersonasAtencion[] {
	const rows: PersonasAtencion[] = [];
	if (sources.correosConFallo) {
		rows.push({ id: 'correos', texto: `${plural(sources.correosConFallo, 'correo inválido o ausente', 'correos inválidos o ausentes')}`, ruta: CALIDAD_HUB_ROUTE, queryParams: { tarjeta: 'correos' } });
	}
	if (sources.sinCorreoApoderado) {
		rows.push({
			id: 'sin-correo-apoderado',
			texto: `${plural(sources.sinCorreoApoderado, 'estudiante sin correo de apoderado', 'estudiantes sin correo de apoderado')}`,
			ruta: CALIDAD_HUB_ROUTE,
		});
	}
	return rows;
}

export function buildPersonasWidgetSummary(sources: PersonasWidgetSources): PersonasWidgetSummary {
	const { donut, total } = buildPersonasDonut(sources.stats);
	return {
		kpis: buildPersonasKpis(sources.stats),
		atencion: buildPersonasAtencion(sources),
		charts: { donut, donutTotal: total, calidad: buildCalidadBars(sources) },
	};
}

/** Ninguna consulta respondió: el widget se oculta. */
export function hasAnySource(sources: PersonasWidgetSources): boolean {
	return sources.stats !== null || sources.sinCorreoApoderado !== null || sources.correosConFallo !== null;
}
