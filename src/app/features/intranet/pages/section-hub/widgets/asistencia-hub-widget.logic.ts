import type { ChartDatum } from './charts';
import type { AsistenciaAdminEstadisticas, SolicitudJustificacionAsistenciaDto } from '@data/models';

export type HubKpiTone = 'ok' | 'warn' | 'danger' | 'neutral';

export interface AsistenciaHubKpi {
	readonly id: 'presentes' | 'tardanzas' | 'faltas' | 'justificaciones';
	readonly title: string;
	readonly value: string;
	readonly subtitle: string;
	readonly tone: HubKpiTone;
}

export interface AsistenciaHubAttention {
	readonly id: string;
	readonly icon: string;
	readonly text: string;
	readonly route: string;
}

/** Umbrales del % de asistencia del día: verde desde 90, ámbar desde 75, rojo por debajo. */
const PRESENT_OK_FROM = 90;
const PRESENT_WARN_FROM = 75;
const MAX_ATTENTION_ROWS = 4;

export function countPendingJustifications(items: readonly SolicitudJustificacionAsistenciaDto[]): number {
	return items.filter((i) => i.estado === 'PENDIENTE').length;
}

export function presentTone(percent: number): HubKpiTone {
	if (percent >= PRESENT_OK_FROM) return 'ok';
	if (percent >= PRESENT_WARN_FROM) return 'warn';
	return 'danger';
}

function plural(n: number, one: string, many: string): string {
	return n === 1 ? one : many;
}

/** `null` en una fuente = no disponible (sin permiso o con error): se omiten sus KPIs. */
export function buildAsistenciaKpis(
	stats: AsistenciaAdminEstadisticas | null,
	pendingJustifications: number | null,
): AsistenciaHubKpi[] {
	const kpis: AsistenciaHubKpi[] = [];

	if (stats) {
		const hasData = stats.total > 0;
		kpis.push({
			id: 'presentes',
			title: 'Presentes hoy',
			value: hasData ? `${Math.round(stats.porcentajeAsistencia)}%` : '—',
			subtitle: hasData ? `${stats.asistio} de ${stats.total} registrados` : 'Sin registros aún',
			tone: hasData ? presentTone(stats.porcentajeAsistencia) : 'neutral',
		});
		kpis.push({
			id: 'tardanzas',
			title: 'Tardanzas hoy',
			value: String(stats.tardanza),
			subtitle: plural(stats.tardanza, 'persona llegó tarde', 'personas llegaron tarde'),
			tone: stats.tardanza > 0 ? 'warn' : 'ok',
		});
		kpis.push({
			id: 'faltas',
			title: 'Faltas hoy',
			value: String(stats.falta),
			subtitle: plural(stats.falta, 'falta registrada', 'faltas registradas'),
			tone: stats.falta > 0 ? 'danger' : 'ok',
		});
	}

	if (pendingJustifications !== null) {
		kpis.push({
			id: 'justificaciones',
			title: 'Justificaciones',
			value: String(pendingJustifications),
			subtitle: plural(pendingJustifications, 'pendiente de revisar', 'pendientes de revisar'),
			tone: pendingJustifications > 0 ? 'warn' : 'ok',
		});
	}

	return kpis;
}

export function buildAsistenciaAttention(
	stats: AsistenciaAdminEstadisticas | null,
	pendingJustifications: number | null,
): AsistenciaHubAttention[] {
	const rows: AsistenciaHubAttention[] = [];

	if (pendingJustifications !== null && pendingJustifications > 0) {
		rows.push({
			id: 'justificaciones',
			icon: 'pi pi-file-check',
			text: `${pendingJustifications} ${plural(pendingJustifications, 'justificación pendiente', 'justificaciones pendientes')} de aprobar`,
			route: '/intranet/justificacion-asistencia',
		});
	}

	if (stats && stats.total > 0) {
		if (stats.falta > 0) {
			rows.push({
				id: 'faltas',
				icon: 'pi pi-user-minus',
				text: `${stats.falta} ${plural(stats.falta, 'falta registrada', 'faltas registradas')} hoy`,
				route: '/intranet/admin/asistencias/gestion',
			});
		}
		if (stats.incompletas > 0) {
			rows.push({
				id: 'incompletas',
				icon: 'pi pi-clock',
				text: `${stats.incompletas} ${plural(stats.incompletas, 'registro incompleto', 'registros incompletos')} (sin salida)`,
				route: '/intranet/admin/asistencias/gestion',
			});
		}
		if (stats.tardanza > 0) {
			rows.push({
				id: 'tardanzas',
				icon: 'pi pi-exclamation-triangle',
				text: `${stats.tardanza} ${plural(stats.tardanza, 'tardanza', 'tardanzas')} hoy`,
				route: '/intranet/admin/asistencias/panel',
			});
		}
	}

	return rows.slice(0, MAX_ATTENTION_ROWS);
}

export interface AsistenciaDonutData {
	readonly segments: ChartDatum[];
	readonly centerValue: string;
}

/** Donut del día (presentes / tardanzas / faltas). `null` si no hay registros que graficar. */
export function buildAsistenciaDonut(stats: AsistenciaAdminEstadisticas | null): AsistenciaDonutData | null {
	if (!stats) return null;
	const segments: ChartDatum[] = [
		{ label: 'Presentes', value: stats.asistio, tone: 'success' },
		{ label: 'Tardanzas', value: stats.tardanza, tone: 'warn' },
		{ label: 'Faltas', value: stats.falta, tone: 'danger' },
	];
	if (segments.every((s) => !(s.value > 0))) return null;
	return { segments, centerValue: `${Math.round(stats.porcentajeAsistencia)}%` };
}

/** Barra de pendientes: solo existe si la fuente está disponible (`null` = sin permiso o con error). */
export function buildAsistenciaPending(pendingJustifications: number | null): ChartDatum[] {
	if (pendingJustifications === null) return [];
	return [{ label: 'Justificaciones', value: pendingJustifications, tone: pendingJustifications > 0 ? 'warn' : 'success' }];
}
