import type { ConclusionTone } from '@shared/components';

import type { ErrorGroupLista, ErrorSeveridad } from '../models';

// #region Tipos
export interface ErrorGroupsConclusionInput {
	/** La lista ya respondió al menos una vez. */
	ready: boolean;
	loading: boolean;
	failed: boolean;
	/** Grupos de la página actual, tal como llegaron del servidor. */
	items: readonly ErrorGroupLista[];
	/** Total del servidor con los filtros aplicados; `null` si no se pudo contar. */
	total: number | null;
	page: number;
	filtered: boolean;
}

export interface ErrorGroupsConclusion {
	tone: ConclusionTone;
	eyebrow: string;
	conclusion: string;
	explanation: string | null;
	/** Grupo pendiente más urgente de la página, si hay. */
	urgent: ErrorGroupLista | null;
	/** `true` cuando la página contiene todos los grupos del total. */
	complete: boolean;
}

const SEVERITY_RANK: Record<ErrorSeveridad, number> = { CRITICAL: 0, ERROR: 1, WARNING: 2 };
const SEVERITY_TONE: Record<ErrorSeveridad, ConclusionTone> = {
	CRITICAL: 'critical',
	ERROR: 'warn',
	WARNING: 'neutral',
};
const SEVERITY_SUBJECT: Record<ErrorSeveridad, [string, string]> = {
	CRITICAL: ['error crítico pendiente', 'errores críticos pendientes'],
	ERROR: ['grupo de errores pendiente', 'grupos de errores pendientes'],
	WARNING: ['aviso pendiente', 'avisos pendientes'],
};
// #endregion

/** Pendiente = sin cerrar, o resuelto que volvió a ocurrir. */
export function isPendingGroup(group: ErrorGroupLista): boolean {
	if (group.estado === 'IGNORADO') return false;
	if (group.estado === 'RESUELTO') return group.contadorPostResolucion > 0;
	return true;
}

/** Severidad primero; a igual severidad, más repetido y luego más reciente. */
export function pickMostUrgent(items: readonly ErrorGroupLista[]): ErrorGroupLista | null {
	const [first] = items
		.filter(isPendingGroup)
		.sort(
			(a, b) =>
				SEVERITY_RANK[a.severidad] - SEVERITY_RANK[b.severidad] ||
				b.contadorTotal - a.contadorTotal ||
				b.ultimaFecha.localeCompare(a.ultimaFecha),
		);
	return first ?? null;
}

/** Conclusión de la lista de errores. Cuenta solo lo que está en la página y lo dice. */
export function buildErrorGroupsConclusion(input: ErrorGroupsConclusionInput): ErrorGroupsConclusion {
	const { ready, loading, failed, items, total, page, filtered } = input;

	if (failed || loading || !ready) {
		return {
			tone: 'unknown',
			eyebrow: 'Errores',
			conclusion: failed ? 'Sin datos de errores' : 'Cargando los errores…',
			explanation: failed ? 'No se pudo cargar la lista. Usa «Refrescar» para volver a intentarlo.' : null,
			urgent: null,
			complete: false,
		};
	}

	const complete = total !== null && page === 1 && items.length >= total;
	const eyebrow = complete ? 'Errores · histórico' : `Errores · histórico · página ${page}`;
	const scope = complete ? '' : ' en esta página';
	const totalText =
		total === null
			? 'No se pudo obtener el total de grupos.'
			: `${total} ${total === 1 ? 'grupo' : 'grupos'} en total${filtered ? ' con los filtros actuales' : ''}.`;
	const urgent = pickMostUrgent(items);
	const base = { eyebrow, urgent, complete };

	if (urgent) {
		const count = items.filter((g) => isPendingGroup(g) && g.severidad === urgent.severidad).length;
		const subject = SEVERITY_SUBJECT[urgent.severidad][count === 1 ? 0 : 1];
		return {
			...base,
			tone: SEVERITY_TONE[urgent.severidad],
			conclusion: `${count} ${subject}${scope}`,
			explanation: `Empieza por «${urgent.mensajeRepresentativo}». ${totalText}`,
		};
	}

	if (items.length === 0 && filtered) {
		return { ...base, tone: 'neutral', conclusion: `Ningún grupo coincide con los filtros${scope}`, explanation: totalText };
	}

	if (complete && !filtered) {
		return { ...base, tone: 'ok', conclusion: 'No hay errores pendientes de revisión', explanation: totalText };
	}

	return {
		...base,
		tone: 'neutral',
		conclusion: complete ? 'Sin pendientes entre los resultados filtrados' : 'Sin pendientes en esta página',
		explanation: `Otras páginas o filtros pueden tener más. ${totalText}`,
	};
}
