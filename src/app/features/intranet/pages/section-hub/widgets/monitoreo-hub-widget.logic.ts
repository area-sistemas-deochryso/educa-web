import type { BadgeLevel, HubBadges, HubExtras } from '../../admin/monitoreo/models/monitoreo-hub-badges.models';
import type { ChartDatum } from './charts';

/** Donut de correos por estado (enviados/pendientes/fallidos) y la ventana que cubre. Vacío si no hay envíos. */
export function mapMonitoreoCorreosChart(extras: HubExtras): { segments: ChartDatum[]; total: number; window: string } {
	const o = extras.outbox;
	if (!o) return { segments: [], total: 0, window: '' };
	const segments: ChartDatum[] = [
		{ label: 'Enviados', value: o.enviados, tone: 'success' },
		{ label: 'Pendientes', value: o.pendientes, tone: 'warn' },
		{ label: 'Fallidos', value: o.fallidos, tone: 'danger' },
	];
	const total = segments.reduce((sum, s) => sum + Math.max(0, s.value || 0), 0);
	return total > 0 ? { segments, total, window: o.timeWindowLabel ?? '' } : { segments: [], total: 0, window: '' };
}

/** Barras de pendientes de revisión por tema. Omite lo que no cargó; vacío si todo es 0. */
export function mapMonitoreoPendientesBars(extras: HubExtras): ChartDatum[] {
	const rows: { label: string; value: number | null; tone: ChartDatum['tone'] }[] = [
		{ label: 'Errores nuevos', value: extras.errorsNuevos, tone: 'danger' },
		{ label: 'Reportes nuevos', value: extras.reportesNuevos, tone: 'warn' },
		{ label: 'Reportes en curso', value: extras.reportesEnProgreso, tone: 'info' },
		{ label: 'Candidatas a bloqueo', value: extras.candidatosBlacklist, tone: 'warn' },
		{ label: 'Rechazos rate limit (1 h)', value: extras.rateLimitRechazados, tone: 'danger' },
	];
	const known: ChartDatum[] = [];
	for (const r of rows) if (r.value !== null) known.push({ label: r.label, value: r.value, tone: r.tone });
	return known.some((r) => r.value > 0) ? known : [];
}

export type MonitoreoKpiTone = 'danger' | 'warn' | 'success';

export interface MonitoreoKpi {
	id: 'errores' | 'correos' | 'rate-limit';
	titulo: string;
	valor: string;
	subtitulo: string;
	tone: MonitoreoKpiTone;
}

export interface MonitoreoAtencion {
	id: 'errores-nuevos' | 'correos-falla' | 'rate-limit';
	texto: string;
	ruta: string;
}

const RUTA_ERRORES = '/intranet/admin/monitoreo/incidencias/errores';
const RUTA_CORREOS = '/intranet/admin/monitoreo/correos/bandeja';
const RUTA_RATE_LIMIT = '/intranet/admin/monitoreo/seguridad/rate-limit';

/** Nivel del badge → tono del KPI; `unknown` (sin dato) no se muestra. */
export function toneFromLevel(level: BadgeLevel): MonitoreoKpiTone | null {
	if (level === 'critical') return 'danger';
	if (level === 'warn') return 'warn';
	if (level === 'ok') return 'success';
	return null;
}

function plural(n: number, singular: string, pluralForm: string): string {
	return `${n} ${n === 1 ? singular : pluralForm}`;
}

/** KPIs del hub: grupos de errores sin revisar, correos pendientes/fallidos del día y rechazos por límite (última hora). Omite los que no cargaron. */
export function mapMonitoreoKpis(badges: HubBadges): MonitoreoKpi[] {
	const kpis: MonitoreoKpi[] = [];
	const errores = toneFromLevel(badges.errores.level);
	if (errores && badges.errores.count !== null) {
		kpis.push({
			id: 'errores',
			titulo: 'Errores nuevos',
			valor: String(badges.errores.count),
			subtitulo: 'grupos sin revisar',
			tone: errores,
		});
	}
	const correos = toneFromLevel(badges.bandeja.level);
	if (correos && badges.bandeja.count !== null) {
		kpis.push({
			id: 'correos',
			titulo: 'Correos por revisar',
			valor: String(badges.bandeja.count),
			subtitulo: 'pendientes o fallidos hoy',
			tone: correos,
		});
	}
	const rate = toneFromLevel(badges.rateLimit.level);
	if (rate && badges.rateLimit.count !== null) {
		kpis.push({
			id: 'rate-limit',
			titulo: 'Rate limit',
			valor: String(badges.rateLimit.count),
			subtitulo: 'rechazos en la última hora',
			tone: rate,
		});
	}
	return kpis;
}

/** Filas «Requiere atención»: errores NUEVO sin revisar, correos en falla y rechazos recientes. */
export function mapMonitoreoAtencion(badges: HubBadges, extras: HubExtras): MonitoreoAtencion[] {
	const filas: MonitoreoAtencion[] = [];
	const errores = badges.errores.count;
	if (errores) {
		filas.push({
			id: 'errores-nuevos',
			texto: `${plural(errores, 'grupo de errores nuevo', 'grupos de errores nuevos')} sin revisar`,
			ruta: RUTA_ERRORES,
		});
	}
	const correos = badges.bandeja.count;
	const fallidos = extras.outbox?.fallidos ?? 0;
	if (correos) {
		const detalle = fallidos > 0 ? ' (hay envíos fallidos)' : '';
		filas.push({
			id: 'correos-falla',
			texto: `${plural(correos, 'correo pendiente o fallido', 'correos pendientes o fallidos')} hoy${detalle}`,
			ruta: RUTA_CORREOS,
		});
	}
	const rechazos = extras.rateLimitRechazados;
	if (rechazos && badges.rateLimit.level !== 'ok') {
		filas.push({
			id: 'rate-limit',
			texto: `${plural(rechazos, 'rechazo', 'rechazos')} por rate limit en la última hora`,
			ruta: RUTA_RATE_LIMIT,
		});
	}
	return filas;
}
