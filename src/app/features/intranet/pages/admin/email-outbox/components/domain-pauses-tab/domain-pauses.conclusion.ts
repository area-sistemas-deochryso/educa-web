import { formatDate } from '@angular/common';

import type { EmailDomainPauseListaDto } from '@data/models';
import type { ConclusionTone } from '@shared/components';

export interface DomainPausesConclusionInput {
	/** Todas las pausas cargadas (activas y liberadas), sin los filtros de la tabla. */
	pauses: readonly EmailDomainPauseListaDto[];
	ready: boolean;
	loading: boolean;
	failed: boolean;
}

export interface DomainPausesConclusion {
	tone: ConclusionTone;
	conclusion: string;
	explanation: string | null;
	/** Cargó bien y nunca hubo una pausa: la página no muestra tabla. */
	nothingToList: boolean;
}

/** Desde esta cantidad de proveedores pausados a la vez, el envío general está comprometido. */
const CRITICAL_ACTIVE_PAUSES = 3;

function until(pause: EmailDomainPauseListaDto): string {
	return pause.pausedUntil ? ` hasta el ${formatDate(pause.pausedUntil, 'dd/MM HH:mm', 'en-US')}` : '';
}

export function buildDomainPausesConclusion(input: DomainPausesConclusionInput): DomainPausesConclusion {
	const { pauses, ready, loading, failed } = input;

	if (failed || !ready || loading) {
		const conclusion = loading ? 'Cargando dominios pausados' : 'Sin datos de dominios pausados';
		return { tone: 'unknown', conclusion, explanation: null, nothingToList: false };
	}

	const active = pauses.filter((p) => p.estado);
	const released = pauses.length - active.length;
	const history = released > 0 ? ` Histórico: ${released} ${released === 1 ? 'pausa liberada' : 'pausas liberadas'}.` : '';

	if (active.length === 0) {
		return {
			tone: 'ok',
			conclusion: 'Ningún proveedor de correo está pausado',
			explanation: `Se pausan solos cuando un proveedor retrasa o bloquea muchos correos seguidos.${history}`,
			nothingToList: pauses.length === 0,
		};
	}

	const names = active.map((p) => `${p.dominio}${until(p)}`).join(', ');
	return {
		tone: active.length >= CRITICAL_ACTIVE_PAUSES ? 'critical' : 'warn',
		conclusion:
			active.length === 1
				? `Los envíos a ${active[0].dominio} están pausados`
				: `${active.length} proveedores de correo están pausados`,
		explanation: `Pausados ahora: ${names}.${history}`,
		nothingToList: false,
	};
}
