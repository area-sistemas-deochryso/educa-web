import type { EventoCalendarioActivo, NotificacionLista } from '@data/models';
import { dateToYmd, formatCantidad, ymdToDate } from '@shared/utils';

import type { ChartDatum } from './charts';

export type ComunicacionKpiTone = 'warn' | 'success' | 'neutral';

export interface ComunicacionKpi {
	id: 'eventos-semana' | 'notificaciones-recientes' | 'videoconferencias-hoy';
	titulo: string;
	valor: string;
	subtitulo: string;
	tone: ComunicacionKpiTone;
}

export interface ComunicacionAtencion {
	id: 'eventos-hoy' | 'eventos-manana';
	texto: string;
	ruta: string;
}

export const RUTA_EVENTOS = '/intranet/admin/eventos-calendario';

const WINDOW_DAYS = 7;

/** Suma días a una fecha 'YYYY-MM-DD' (hora local, sin desfase de zona). */
export function addDays(ymd: string, days: number): string {
	const base = ymdToDate(ymd);
	if (!base) return ymd;
	base.setDate(base.getDate() + days);
	return dateToYmd(base);
}

/** Años que cubre la ventana [hoy, hoy + 7 días]: dos si cruza fin de año. */
export function windowYears(today: string, days = WINDOW_DAYS): number[] {
	const first = Number(today.slice(0, 4));
	const last = Number(addDays(today, days).slice(0, 4));
	return last > first ? [first, last] : [first];
}

function startOf(e: EventoCalendarioActivo): string {
	return e.fechaInicio.slice(0, 10);
}

function endOf(e: EventoCalendarioActivo): string {
	return (e.fechaFin ?? e.fechaInicio).slice(0, 10);
}

/** Eventos que ocurren (total o parcialmente) entre hoy y hoy + 7 días, ordenados por inicio. */
export function upcomingEvents(events: EventoCalendarioActivo[], today: string, days = WINDOW_DAYS): EventoCalendarioActivo[] {
	const limit = addDays(today, days);
	return events
		.filter((e) => startOf(e) <= limit && endOf(e) >= today)
		.sort((a, b) => startOf(a).localeCompare(startOf(b)) || (a.hora ?? '').localeCompare(b.hora ?? ''));
}

/** Eventos que están en curso o empiezan en la fecha dada. */
export function eventsOn(events: EventoCalendarioActivo[], ymd: string): EventoCalendarioActivo[] {
	return events.filter((e) => startOf(e) <= ymd && endOf(e) >= ymd);
}

/** Notificaciones activas cuya vigencia empezó en los últimos 7 días (incluye hoy). */
export function recentNotifications(list: NotificacionLista[], today: string, days = WINDOW_DAYS): NotificacionLista[] {
	const since = addDays(today, -days);
	return list.filter((n) => n.estado && n.fechaInicio.slice(0, 10) >= since && n.fechaInicio.slice(0, 10) <= today);
}

export interface VideoconferenceLike {
	momentoHoy?: 'proxima' | 'en_curso' | 'terminada' | null;
}

/** Clases con videoconferencia hoy que aún no terminaron. */
export function pendingVideoconferencesToday(items: VideoconferenceLike[]): number {
	return items.filter((i) => i.momentoHoy === 'proxima' || i.momentoHoy === 'en_curso').length;
}

export interface ComunicacionData {
	events: EventoCalendarioActivo[] | null;
	notifications: NotificacionLista[] | null;
	videoconferences: number | null;
	today: string;
}

/** KPIs con dato; un origen que falló (null) o una videoconferencia sin clases hoy se omiten. */
export function mapKpis(data: ComunicacionData): ComunicacionKpi[] {
	const kpis: ComunicacionKpi[] = [];
	if (data.events) {
		const total = upcomingEvents(data.events, data.today).length;
		kpis.push({
			id: 'eventos-semana',
			titulo: 'Eventos próximos',
			valor: formatCantidad(total),
			subtitulo: 'en los próximos 7 días',
			tone: total > 0 ? 'warn' : 'neutral',
		});
	}
	if (data.notifications) {
		const total = recentNotifications(data.notifications, data.today).length;
		kpis.push({
			id: 'notificaciones-recientes',
			titulo: 'Notificaciones enviadas',
			valor: formatCantidad(total),
			subtitulo: 'en los últimos 7 días',
			tone: 'neutral',
		});
	}
	if (data.videoconferences) {
		kpis.push({
			id: 'videoconferencias-hoy',
			titulo: 'Videoconferencias hoy',
			valor: formatCantidad(data.videoconferences),
			subtitulo: data.videoconferences === 1 ? 'clase pendiente' : 'clases pendientes',
			tone: 'success',
		});
	}
	return kpis;
}

function describeEvents(day: 'hoy' | 'mañana', events: EventoCalendarioActivo[]): string {
	if (events.length === 1) return `${day === 'hoy' ? 'Hoy' : 'Mañana'}: ${events[0].titulo}`;
	return `${formatCantidad(events.length)} eventos ${day}`;
}

/** Eventos de hoy y de mañana. */
export function mapAtencion(events: EventoCalendarioActivo[] | null, today: string): ComunicacionAtencion[] {
	if (!events) return [];
	const filas: ComunicacionAtencion[] = [];
	const hoy = eventsOn(events, today);
	if (hoy.length) filas.push({ id: 'eventos-hoy', texto: describeEvents('hoy', hoy), ruta: RUTA_EVENTOS });
	const manana = eventsOn(events, addDays(today, 1));
	if (manana.length) filas.push({ id: 'eventos-manana', texto: describeEvents('mañana', manana), ruta: RUTA_EVENTOS });
	return filas;
}

const WEEKDAY_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

/** Eventos por día de los próximos 7 días (hoy incluido). `null` si no hay ningún evento: el gráfico se oculta. */
export function buildWeekTimeline(events: EventoCalendarioActivo[] | null, today: string, days = WINDOW_DAYS): ChartDatum[] | null {
	if (!events) return null;
	const bars: ChartDatum[] = [];
	for (let i = 0; i < days; i++) {
		const ymd = addDays(today, i);
		const date = ymdToDate(ymd);
		const value = eventsOn(events, ymd).length;
		const prefix = i === 0 ? 'Hoy' : date ? WEEKDAY_SHORT[date.getDay()] : ymd.slice(8);
		bars.push({ label: `${prefix} ${ymd.slice(8)}`, value, tone: value > 0 ? 'info' : 'neutral' });
	}
	return bars.some((b) => b.value > 0) ? bars : null;
}

export interface VideoconferenceProgress {
	done: number;
	total: number;
}

/** Clases con videoconferencia hoy: terminadas sobre total. `null` si hoy no hay ninguna. */
export function videoconferenceProgress(items: VideoconferenceLike[]): VideoconferenceProgress | null {
	const today = items.filter((i) => i.momentoHoy);
	if (today.length === 0) return null;
	return { done: today.filter((i) => i.momentoHoy === 'terminada').length, total: today.length };
}

export interface LastNotification {
	titulo: string;
	fecha: string;
}

/** Última notificación enviada (por fecha de creación; sin ella, por inicio de vigencia). */
export function lastNotification(list: NotificacionLista[] | null): LastNotification | null {
	if (!list?.length) return null;
	const stamp = (n: NotificacionLista): string => n.fechaCreacion || n.fechaInicio || '';
	const latest = [...list].sort((a, b) => stamp(b).localeCompare(stamp(a)))[0];
	const ymd = stamp(latest).slice(0, 10);
	const date = ymdToDate(ymd);
	if (!date || !latest.titulo) return null;
	return { titulo: latest.titulo, fecha: `${WEEKDAY_SHORT[date.getDay()]} ${ymd.slice(8)}/${ymd.slice(5, 7)}` };
}
