import type { BlacklistEstadisticas, EmailBlacklistFiltroEstado } from '@data/models';
import type { ConclusionTone } from '@shared/components';

export interface BlacklistConclusionInput {
	loading: boolean;
	failed: boolean;
	/** Total del listado con los filtros aplicados. */
	filteredTotal: number;
	estadisticas: BlacklistEstadisticas | null;
	filterEstado: EmailBlacklistFiltroEstado | null;
	/** Hay búsqueda o filtro de motivo: la cifra no es el universo. */
	narrowed: boolean;
}

export interface BlacklistConclusion {
	tone: ConclusionTone;
	eyebrow: string;
	conclusion: string;
	explanation: string | null;
	action: 'retry' | 'only-active' | null;
}

const EYEBROW_NOW = 'Correos bloqueados · ahora';
const EYEBROW_HISTORY = 'Correos bloqueados · histórico';

export function buildBlacklistConclusion(input: BlacklistConclusionInput): BlacklistConclusion {
	const { loading, failed, estadisticas, filterEstado, narrowed } = input;
	const base: BlacklistConclusion = {
		tone: 'neutral',
		eyebrow: EYEBROW_NOW,
		conclusion: '',
		explanation: null,
		action: null,
	};

	if (loading) return { ...base, tone: 'unknown', conclusion: 'Consultando los correos bloqueados…' };
	if (failed || !estadisticas) {
		return { ...base, tone: 'unknown', conclusion: 'No se pudo cargar la lista de bloqueos', action: 'retry' };
	}

	const scope = narrowed ? ' con estos filtros' : '';
	const count = input.filteredTotal;

	if (filterEstado === 'inactiva') {
		return {
			...base,
			eyebrow: EYEBROW_HISTORY,
			conclusion: `${plural(count, 'bloqueo despejado', 'bloqueos despejados')}${scope}`,
		};
	}

	if (narrowed) {
		const [one, many] =
			filterEstado === 'activa'
				? ['correo bloqueado', 'correos bloqueados']
				: ['registro de bloqueo', 'registros de bloqueo'];
		return { ...base, conclusion: `${plural(count, one, many)}${scope}` };
	}

	// Sin búsqueda ni motivo: la cifra es la global del servidor, no la de la página.
	const { total, activas, inactivas } = estadisticas;
	const history =
		total > 0
			? `${plural(total, 'registro', 'registros')} en total · ${plural(inactivas, 'despejado', 'despejados')}.`
			: null;
	if (activas === 0) {
		return { ...base, tone: 'ok', conclusion: 'No hay direcciones bloqueadas', explanation: history };
	}
	return {
		...base,
		tone: 'warn',
		conclusion: activas === 1 ? '1 dirección no recibe avisos' : `${activas} direcciones no reciben avisos`,
		explanation: history,
		action: filterEstado === 'activa' ? null : 'only-active',
	};
}

function plural(count: number, one: string, many: string): string {
	return `${count} ${count === 1 ? one : many}`;
}
