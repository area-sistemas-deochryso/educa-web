import type {
	EmailQuarantineEstadisticas,
	EmailQuarantineFiltroEstado,
	EmailQuarantineListaDto,
} from '@data/models';
import type { ConclusionTone } from '@shared/components';

import { retryRemaining } from '../../utils/retry-remaining';

export interface QuarantineConclusionInput {
	loading: boolean;
	failed: boolean;
	estadisticas: EmailQuarantineEstadisticas | null;
	filterEstado: EmailQuarantineFiltroEstado | null;
	/** Hay búsqueda o filtro de motivo: la cifra no es el universo. */
	narrowed: boolean;
	/** Solo la página cargada. */
	items: readonly EmailQuarantineListaDto[];
	now: Date;
}

export interface QuarantineConclusion {
	tone: ConclusionTone;
	eyebrow: string;
	conclusion: string;
	explanation: string | null;
	action: 'retry' | 'only-active' | 'open-next' | null;
	/** Cuarentena con el reintento más próximo de la página cargada. */
	next: EmailQuarantineListaDto | null;
}

const EYEBROW_NOW = 'Cuarentena · ahora';
const EYEBROW_HISTORY = 'Cuarentena · histórico';

export function buildQuarantineConclusion(input: QuarantineConclusionInput): QuarantineConclusion {
	const { loading, failed, estadisticas, filterEstado, narrowed, items, now } = input;
	const base: QuarantineConclusion = {
		tone: 'neutral',
		eyebrow: EYEBROW_NOW,
		conclusion: '',
		explanation: null,
		action: null,
		next: null,
	};

	if (loading) return { ...base, tone: 'unknown', conclusion: 'Consultando las cuarentenas…' };
	if (failed || !estadisticas) {
		return { ...base, tone: 'unknown', conclusion: 'No se pudo cargar la cuarentena', action: 'retry' };
	}

	const scope = narrowed ? ' con estos filtros' : '';

	if (filterEstado === 'liberada') {
		return {
			...base,
			eyebrow: EYEBROW_HISTORY,
			conclusion: `${plural(estadisticas.liberadas, 'cuarentena liberada', 'cuarentenas liberadas')}${scope}`,
		};
	}

	if (filterEstado !== 'activa') {
		return {
			...base,
			eyebrow: EYEBROW_HISTORY,
			conclusion: `${plural(estadisticas.total, 'registro de cuarentena', 'registros de cuarentena')}${scope}`,
			explanation: 'Incluye activas y liberadas.',
			action: 'only-active',
		};
	}

	const count = estadisticas.activas;
	if (count === 0) {
		return { ...base, tone: narrowed ? 'neutral' : 'ok', conclusion: `No hay cuarentenas activas${scope}` };
	}

	const next = nextRetry(items);
	const remaining = next ? retryRemaining(next.retryAfter, now) : null;
	const where = count > items.length ? ' de esta página' : '';

	return {
		...base,
		tone: narrowed ? 'neutral' : 'warn',
		conclusion: `${plural(count, 'cuarentena activa', 'cuarentenas activas')}${scope}`,
		explanation:
			next && remaining
				? `El reintento más próximo${where} es ${remaining}: ${next.destinatario}.`
				: 'No reciben envíos hasta que venza el plazo o las liberes.',
		action: next ? 'open-next' : null,
		next,
	};
}

function nextRetry(items: readonly EmailQuarantineListaDto[]): EmailQuarantineListaDto | null {
	return items
		.filter((item) => item.estado && !Number.isNaN(Date.parse(item.retryAfter)))
		.reduce<EmailQuarantineListaDto | null>(
			(best, item) => (!best || Date.parse(item.retryAfter) < Date.parse(best.retryAfter) ? item : best),
			null,
		);
}

function plural(count: number, one: string, many: string): string {
	return `${count} ${count === 1 ? one : many}`;
}
