import type { TicketAdminDto } from '../../admin/ayuda-tickets/models/ticket-admin.models';
import type { ChartDatum } from './charts';

export const AYUDA_BANDEJA_ROUTE = '/intranet/admin/ayuda/tickets/bandeja';
export const STALE_HOURS = 48;
export const ATTENTION_MAX_ROWS = 4;

export type KpiTone = 'success' | 'warn' | 'danger' | 'neutral';

export interface AyudaKpi {
	key: 'abiertos' | 'nuevosHoy' | 'sinResponder';
	title: string;
	value: number;
	subtitle: string;
	tone: KpiTone;
}

export interface AyudaAttentionRow {
	id: number;
	title: string;
	detail: string;
	ageLabel: string;
}

export interface AyudaHubSummary {
	kpis: AyudaKpi[];
	attention: AyudaAttentionRow[];
	/** Tickets por estado; vacío si no hay tickets. */
	statusChart: ChartDatum[];
	/** Tickets abiertos por antigüedad; vacío si no hay abiertos. */
	ageChart: ChartDatum[];
}

const HOUR_MS = 3_600_000;

/** Ticket abierto = aún no resuelto (PENDIENTE o EN_REVISION). */
export function isOpen(ticket: TicketAdminDto): boolean {
	return ticket.estado !== 'RESUELTO';
}

function ageHours(ticket: TicketAdminDto, now: Date): number {
	const created = new Date(ticket.fechaReg).getTime();
	if (Number.isNaN(created)) return 0;
	return Math.max(0, (now.getTime() - created) / HOUR_MS);
}

function isSameLocalDay(iso: string, now: Date): boolean {
	const d = new Date(iso);
	return (
		d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
	);
}

export function formatAge(hours: number): string {
	if (hours < 1) return 'hace menos de 1 h';
	if (hours < 48) return `hace ${Math.floor(hours)} h`;
	return `hace ${Math.floor(hours / 24)} días`;
}

function plural(n: number, one: string, many: string): string {
	return n === 1 ? one : many;
}

function truncate(text: string, max: number): string {
	const clean = text.replace(/\s+/g, ' ').trim();
	return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

/** Mapea la bandeja admin a KPIs + filas de atención (los tickets abiertos más antiguos sin resolver). */
export function buildAyudaSummary(tickets: readonly TicketAdminDto[], now: Date = new Date()): AyudaHubSummary {
	const open = tickets.filter(isOpen);
	const stale = open.filter((t) => ageHours(t, now) > STALE_HOURS);
	const newToday = tickets.filter((t) => isSameLocalDay(t.fechaReg, now));
	const pendientes = open.filter((t) => t.estado === 'PENDIENTE').length;

	const kpis: AyudaKpi[] = [
		{
			key: 'abiertos',
			title: 'Abiertos',
			value: open.length,
			subtitle: `${pendientes} ${plural(pendientes, 'pendiente', 'pendientes')} de revisar`,
			tone: open.length === 0 ? 'success' : 'neutral',
		},
		{
			key: 'nuevosHoy',
			title: 'Nuevos hoy',
			value: newToday.length,
			subtitle: newToday.length === 0 ? 'Sin tickets nuevos' : 'Recibidos en el día',
			tone: newToday.length === 0 ? 'success' : 'warn',
		},
		{
			key: 'sinResponder',
			title: `Sin resolver > ${STALE_HOURS} h`,
			value: stale.length,
			subtitle: stale.length === 0 ? 'Todo al día' : 'Requieren seguimiento',
			tone: stale.length === 0 ? 'success' : 'danger',
		},
	];

	const attention = [...stale]
		.sort((a, b) => new Date(a.fechaReg).getTime() - new Date(b.fechaReg).getTime())
		.slice(0, ATTENTION_MAX_ROWS)
		.map((t) => ({
			id: t.id,
			title: `${t.tipoNombre}: ${truncate(t.descripcion, 60)}`,
			detail: `${t.usuarioNombre} · ${t.estado === 'PENDIENTE' ? 'Pendiente' : 'En revisión'}`,
			ageLabel: formatAge(ageHours(t, now)),
		}));

	const count = (estado: TicketAdminDto['estado']): number => tickets.filter((t) => t.estado === estado).length;
	const statusChart: ChartDatum[] = [
		{ label: 'Pendientes', value: count('PENDIENTE'), tone: 'danger' },
		{ label: 'En revisión', value: count('EN_REVISION'), tone: 'warn' },
		{ label: 'Resueltos', value: count('RESUELTO'), tone: 'success' },
	];
	const within24 = open.filter((t) => ageHours(t, now) <= 24).length;
	const over48 = stale.length;
	const ageChart: ChartDatum[] = [
		{ label: 'Hasta 24 h', value: within24, tone: 'success' },
		{ label: '24 a 48 h', value: open.length - within24 - over48, tone: 'warn' },
		{ label: 'Más de 48 h', value: over48, tone: 'danger' },
	];

	return {
		kpis,
		attention,
		statusChart: tickets.length > 0 ? statusChart : [],
		ageChart: open.length > 0 ? ageChart : [],
	};
}
