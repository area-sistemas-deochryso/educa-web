import type { EmailDeferEventDto } from '@data/models';
import type { ConclusionTone } from '@shared/components';

export interface DeferEventsConclusionInput {
	/** Eventos de la página visible. */
	events: readonly EmailDeferEventDto[];
	/** Total del filtro (paginación server-side). */
	total: number;
	/** `false` hasta que hay una respuesta correcta del listado. */
	loaded: boolean;
	loading: boolean;
	failed: boolean;
	filterDesde: Date | null;
	filterHasta: Date | null;
	hasOtherFilters: boolean;
	now?: Date;
}

export interface DeferEventsConclusion {
	tone: ConclusionTone;
	eyebrow: string;
	conclusion: string;
	explanation: string | null;
	/** Evento más grave de la página, para la acción de la conclusión. */
	worstId: number | null;
}

const WARNING_72H = 'WARNING_DELAYED_72H';
const DOMAIN_BLOCKED = 'DOMAIN_BLOCKED';

function periodLabel(input: DeferEventsConclusionInput): string {
	const { filterDesde, filterHasta, now = new Date() } = input;
	if (!filterDesde && !filterHasta) return 'sin filtro de fechas';
	if (filterDesde?.toDateString() === now.toDateString() && !filterHasta) return 'hoy';
	return 'fechas filtradas';
}

export function buildDeferEventsConclusion(input: DeferEventsConclusionInput): DeferEventsConclusion {
	const { events, total, loaded, loading, failed } = input;
	const eyebrow = `Eventos de retraso · ${periodLabel(input)}`;
	const empty = { eyebrow, explanation: null, worstId: null };

	if (loading) return { ...empty, tone: 'unknown', conclusion: 'Cargando eventos de retraso' };
	if (failed || !loaded) return { ...empty, tone: 'unknown', conclusion: 'Sin datos de eventos de retraso' };

	if (total === 0) {
		const filtered = input.hasOtherFilters || !!input.filterDesde || !!input.filterHasta;
		return filtered
			? { ...empty, tone: 'neutral', conclusion: 'Ningún evento coincide con los filtros' }
			: { ...empty, tone: 'ok', conclusion: 'No hay eventos de retraso registrados' };
	}

	const blocked = events.filter((e) => e.tipo === DOMAIN_BLOCKED);
	const late = events.filter((e) => e.tipo === WARNING_72H);
	const complete = total <= events.length;
	const facts: string[] = [];
	if (blocked.length) facts.push(`${blocked.length} de bloqueo de dominio`);
	if (late.length) facts.push(`${late.length} con 72 horas sin entregarse`);

	const recipients = new Set(events.map((e) => e.destinatario));
	const [onlyRecipient] = recipients;
	if (complete && total > 1 && recipients.size === 1 && onlyRecipient) {
		facts.push(`todos de ${onlyRecipient}`);
	}

	const scope = complete ? '' : `En esta página (${events.length} de ${total}): `;
	return {
		eyebrow,
		tone: blocked.length ? 'critical' : 'warn',
		conclusion: total === 1 ? '1 evento de retraso' : `${total} eventos de retraso`,
		explanation: facts.length ? `${scope}${facts.join(', ')}.` : null,
		worstId: (blocked[0] ?? late[0] ?? events[0])?.id ?? null,
	};
}
