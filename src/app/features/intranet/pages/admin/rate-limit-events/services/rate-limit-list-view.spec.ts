import { describe, expect, it } from 'vitest';

import type { RateLimitEventListaDto } from '../models';
import { eventDetailRows, eventMeta, eventTitle } from './rate-limit-list-view';

const sample: RateLimitEventListaDto = {
	id: 1,
	correlationId: null,
	endpoint: '/api/test',
	httpMethod: 'POST',
	policy: null,
	usuarioDniMasked: null,
	usuarioRol: null,
	limiteEfectivo: 30,
	tokensConsumidos: 30,
	fueRechazado: true,
	ipAddress: null,
	fecha: '2026-04-21T10:05:00',
};

describe('rate-limit-list-view', () => {
	it('título y línea de contexto', () => {
		expect(eventTitle(sample)).toBe('POST /api/test');
		expect(eventMeta(sample)).toBe('21/04 10:05 · Anónimo');
	});

	it('filas del detalle: política global y uso', () => {
		expect(eventDetailRows(sample).map((r) => r.value)).toEqual(['global', '30 de 30', 'Anónimo']);
		expect(eventDetailRows({ ...sample, limiteEfectivo: null, tokensConsumidos: null })[1].value).toBeNull();
	});
});
