import { describe, expect, it } from 'vitest';

import type { EmailDeferEventDto } from '@data/models';

import { buildDeferEventsConclusion, type DeferEventsConclusionInput } from './defer-events.conclusion';

function event(id: number, over: Partial<EmailDeferEventDto> = {}): EmailDeferEventDto {
	return {
		id,
		fecha: '2026-12-21T10:00:00',
		tipo: 'WARNING_DELAYED_24H',
		destinatario: 'rosa@ejemplo.com',
		dominio: 'ejemplo.com',
		statusCode: null,
		diagnosticCode: null,
		emailOutboxId: null,
		correlationId: null,
		...over,
	};
}

function input(over: Partial<DeferEventsConclusionInput> = {}): DeferEventsConclusionInput {
	return {
		events: [],
		total: 0,
		loaded: true,
		loading: false,
		failed: false,
		filterDesde: null,
		filterHasta: null,
		hasOtherFilters: false,
		...over,
	};
}

describe('buildDeferEventsConclusion', () => {
	it.each([{ loaded: false }, { failed: true }, { loading: true }])('sin respuesta no afirma nada: %o', (over) => {
		expect(buildDeferEventsConclusion(input(over)).tone).toBe('unknown');
	});

	it('vacío sin filtros está en orden; vacío filtrado es neutro', () => {
		expect(buildDeferEventsConclusion(input()).tone).toBe('ok');
		expect(buildDeferEventsConclusion(input({ hasOtherFilters: true })).tone).toBe('neutral');
	});

	it('con más páginas aclara que el detalle es de la página', () => {
		const result = buildDeferEventsConclusion(input({ events: [event(1, { tipo: 'WARNING_DELAYED_72H' })], total: 40 }));
		expect(result.conclusion).toBe('40 eventos de retraso');
		expect(result.explanation).toBe('En esta página (1 de 40): 1 con 72 horas sin entregarse.');
	});

	it('un bloqueo de dominio es urgente y es el más grave', () => {
		const events = [event(1), event(2, { tipo: 'DOMAIN_BLOCKED' })];
		const result = buildDeferEventsConclusion(input({ events, total: 2 }));
		expect(result.tone).toBe('critical');
		expect(result.worstId).toBe(2);
		expect(result.explanation).toContain('todos de rosa@ejemplo.com');
	});
});
