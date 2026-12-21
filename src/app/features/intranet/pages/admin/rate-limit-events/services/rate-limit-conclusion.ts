import type { ConclusionTone } from '@shared/components';

import type { RateLimitStats } from '../models';

/** Por encima de esto los rechazos de la ventana se consideran de alto volumen. */
export const HIGH_REJECTION_THRESHOLD = 50;

export interface RateLimitConclusion {
	tone: ConclusionTone;
	eyebrow: string;
	conclusion: string;
	explanation: string | null;
}

export function buildRateLimitConclusion(stats: RateLimitStats | null, loading: boolean): RateLimitConclusion {
	if (loading || !stats) {
		return {
			tone: 'unknown',
			eyebrow: 'Límite de peticiones',
			conclusion: loading ? 'Consultando los rechazos…' : 'Sin datos de rechazos',
			explanation: loading ? null : 'No se pudo cargar el resumen. Usa «Refrescar» para volver a intentarlo.',
		};
	}

	const period = `últimas ${stats.horas} horas`;
	const eyebrow = `Límite de peticiones · ${period}`;
	const rejected = stats.totalRechazados;

	if (rejected === 0) {
		return {
			tone: 'ok',
			eyebrow,
			conclusion: `Sin rechazos en las ${period}`,
			explanation: 'La tabla de abajo muestra todo el historial.',
		};
	}

	const top = [...stats.topEndpoints].sort((a, b) => b.rechazados - a.rechazados)[0];
	return {
		tone: rejected > HIGH_REJECTION_THRESHOLD ? 'critical' : 'warn',
		eyebrow,
		conclusion: `${rejected} ${rejected === 1 ? 'petición rechazada' : 'peticiones rechazadas'} en las ${period}`,
		explanation:
			top && top.rechazados > 0
				? `Entre los endpoints más activos, el que más rechazos tiene es ${top.key} (${top.rechazados}).`
				: null,
	};
}
