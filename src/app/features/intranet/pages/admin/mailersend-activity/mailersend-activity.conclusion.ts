import { formatDateLocalIso } from '@core/helpers';
import type { ConclusionTone } from '@shared/components';

import type { MailerSendEmail, MailerSendEstado } from './mailersend-activity.models';

/** Filtro con el que se obtuvo lo que está en pantalla. */
export interface MailerSendAppliedFilter {
	desde: Date;
	hasta: Date;
	estados: readonly MailerSendEstado[];
	destinatario: string;
	page: number;
}

export interface MailerSendConclusionInput {
	/** `null` hasta que hay una respuesta. */
	applied: MailerSendAppliedFilter | null;
	items: readonly MailerSendEmail[];
	hasNext: boolean;
	loading: boolean;
	failed: boolean;
	/** `YYYY-MM-DD` de hoy en Lima. */
	today: string;
	estadoLabels: Record<MailerSendEstado, string>;
}

export interface MailerSendConclusion {
	tone: ConclusionTone;
	eyebrow: string;
	conclusion: string;
	explanation: string | null;
	/** Sin resultados en la primera página: se ofrece ampliar las fechas. */
	isEmpty: boolean;
}

const shortDate = (date: Date): string => formatDateLocalIso(date).split('-').reverse().slice(0, 2).join('/');
const emails = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;

export function buildMailerSendConclusion(input: MailerSendConclusionInput): MailerSendConclusion {
	const { applied, items, hasNext, loading, failed, today, estadoLabels } = input;

	if (loading || failed || !applied) {
		const conclusion = loading ? 'Consultando MailerSend' : 'Sin datos de MailerSend';
		return { tone: 'unknown', eyebrow: 'Correos en MailerSend', conclusion, explanation: null, isEmpty: false };
	}

	const { desde, hasta, estados, destinatario, page } = applied;
	const sameDay = formatDateLocalIso(desde) === formatDateLocalIso(hasta);
	const isToday = sameDay && formatDateLocalIso(desde) === today;
	const range = sameDay ? shortDate(desde) : `${shortDate(desde)} a ${shortDate(hasta)}`;
	const period = isToday ? 'hoy' : range;

	const states = estados.length ? estados.map((e) => estadoLabels[e]).join(', ') : 'todos';
	const recipient = destinatario.trim() ? `, destinatario «${destinatario.trim()}»` : '';
	const filter = `Filtro aplicado: ${range}, estados: ${states}${recipient}.`;
	const eyebrow = `Correos en MailerSend · ${period}`;
	const base = { eyebrow, explanation: filter, isEmpty: false };

	if (items.length === 0) {
		if (page > 1) return { ...base, tone: 'neutral', conclusion: 'Esta página no tiene correos' };
		const coversProblems = !estados.length || (estados.includes('queued') && estados.includes('rejected'));
		return coversProblems && !recipient
			? { ...base, tone: 'ok', conclusion: 'No hay correos en cola ni rechazados', isEmpty: true }
			: { ...base, tone: 'neutral', conclusion: 'Ningún correo coincide con el filtro', isEmpty: true };
	}

	// MailerSend no devuelve el total: con más de una página, las cifras son de la página visible.
	const scope = page > 1 || hasNext ? ' en esta página' : '';
	const rejected = items.filter((m) => m.status === 'rejected').length;
	const queued = items.filter((m) => m.status === 'queued').length;

	if (rejected > 0) {
		const conclusion = `${emails(rejected, 'correo rechazado', 'correos rechazados')}${scope}`;
		const explanation = queued > 0 ? `Además, ${queued} en cola. ${filter}` : filter;
		return { ...base, tone: 'warn', conclusion, explanation };
	}
	if (queued > 0) {
		return { ...base, tone: 'warn', conclusion: `${emails(queued, 'correo en cola', 'correos en cola')}${scope}` };
	}
	return { ...base, tone: 'neutral', conclusion: `${emails(items.length, 'correo', 'correos')}${scope}` };
}
