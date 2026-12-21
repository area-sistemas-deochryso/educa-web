import type { EmailOutboxLista } from '@data/models';
import type { EmailDashboardPorHora } from '@features/intranet/pages/admin/email-outbox-shared';
import type { ChipTone } from '@shared/components';

export interface HourActivity {
	hora: number;
	/** «08 h» en la franja. */
	short: string;
	/** «08:00» en la lista y el detalle. */
	label: string;
	total: number;
	enviados: number;
	fallidos: number;
	/** Llegaron al servidor de correo y todavía no figuran como enviados. */
	enTransito: number;
}

/** Hora (0-23) en Lima de un instante. */
export function limaHour(instant: Date = new Date()): number {
	const hour = new Intl.DateTimeFormat('en-US', { hour: '2-digit', hourCycle: 'h23', timeZone: 'America/Lima' });
	return Number(hour.format(instant));
}

/** Horas desde las 00 hasta `lastHour` (o hasta la última con actividad, si es posterior). */
export function buildHourActivity(data: readonly EmailDashboardPorHora[], lastHour: number): HourActivity[] {
	const byHour = new Map(data.map((point) => [point.hora, point]));
	const active = data.filter((p) => p.enviados + p.fallidos + p.queLlegaronAlSmtp > 0).map((p) => p.hora);
	const end = Math.min(23, Math.max(lastHour, ...active));

	return Array.from({ length: end + 1 }, (_, hora) => {
		const point = byHour.get(hora);
		const enviados = point?.enviados ?? 0;
		const fallidos = point?.fallidos ?? 0;
		const enTransito = Math.max(0, (point?.queLlegaronAlSmtp ?? 0) - enviados);
		const padded = String(hora).padStart(2, '0');
		return {
			hora,
			short: `${padded} h`,
			label: `${padded}:00`,
			total: enviados + fallidos + enTransito,
			enviados,
			fallidos,
			enTransito,
		};
	});
}

export function hourChip(hour: HourActivity): { label: string; tone: ChipTone } {
	if (hour.fallidos > 0) return { label: hour.fallidos === 1 ? '1 fallido' : `${hour.fallidos} fallidos`, tone: 'critical' };
	if (hour.enTransito > 0) return { label: 'En tránsito', tone: 'info' };
	return { label: 'Entregado', tone: 'ok' };
}

export const failuresOfHour = (items: readonly EmailOutboxLista[], hora: number): EmailOutboxLista[] =>
	items.filter((item) => new Date(item.fechaReg).getHours() === hora);
