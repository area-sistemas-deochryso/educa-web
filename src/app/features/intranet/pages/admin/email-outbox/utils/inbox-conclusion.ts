import type { EmailOutboxEstadisticas, EmailOutboxTendencia } from '@data/models';
import type { ConclusionTone } from '@shared/components';

export interface InboxConclusionInput {
	stats: EmailOutboxEstadisticas;
	trend: readonly EmailOutboxTendencia[];
	/** `false` hasta que la primera carga termina (bien o mal). */
	ready: boolean;
	loading: boolean;
	failed: boolean;
	hasDateFilter: boolean;
	/** `YYYY-MM-DD` de hoy en Lima. */
	today: string;
}

export interface InboxConclusion {
	tone: ConclusionTone;
	eyebrow: string;
	conclusion: string;
	explanation: string | null;
	hasFailed: boolean;
}

const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;

/** Las estadísticas solo responden a las fechas: el período nunca depende de los demás filtros. */
export function buildInboxConclusion(input: InboxConclusionInput): InboxConclusion {
	const { stats, trend, ready, loading, failed, hasDateFilter, today } = input;
	const eyebrow = `Bandeja de correos · ${hasDateFilter ? 'fechas filtradas' : 'histórico'}`;

	// Recargando sin cifra de fallos: los ceros pueden venir de una carga fallida (INV-S07).
	if (failed || !ready || (loading && stats.fallidos === 0)) {
		return { tone: 'unknown', eyebrow, conclusion: 'Sin datos de la bandeja', explanation: null, hasFailed: false };
	}

	const todayPoint = trend.find((point) => point.fecha.startsWith(today));
	const explanation = todayPoint
		? `Hoy: ${plural(todayPoint.enviados, 'enviado', 'enviados')} y ${plural(todayPoint.fallidos, 'fallido', 'fallidos')}.`
		: null;
	const base = { eyebrow, explanation, hasFailed: stats.fallidos > 0 };

	if (stats.fallidos > 0) {
		const conclusion =
			stats.fallidos === 1
				? '1 correo no llegó a su destinatario'
				: `${stats.fallidos} correos no llegaron a su destinatario`;
		return { ...base, tone: 'critical', conclusion };
	}
	if (stats.total === 0) return { ...base, tone: 'neutral', conclusion: 'No hay correos registrados' };
	const waiting = stats.pendientes + stats.enProceso;
	if (waiting > 0) {
		return { ...base, tone: 'neutral', conclusion: `${plural(waiting, 'correo espera', 'correos esperan')} su envío` };
	}
	return { ...base, tone: 'ok', conclusion: 'Ningún correo fallido' };
}
