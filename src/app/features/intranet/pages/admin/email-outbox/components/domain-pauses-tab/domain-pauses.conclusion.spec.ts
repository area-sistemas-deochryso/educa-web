import { describe, expect, it } from 'vitest';

import type { EmailDomainPauseListaDto } from '@data/models';

import { buildDomainPausesConclusion } from './domain-pauses.conclusion';

const pause = (dominio: string, estado = true) => ({ dominio, estado, pausedUntil: '' }) as EmailDomainPauseListaDto;
const loaded = { ready: true, loading: false, failed: false };

describe('buildDomainPausesConclusion', () => {
	it.each([{ failed: true }, { ready: false }, { loading: true }])('sin respuesta no afirma nada: %o', (over) => {
		const result = buildDomainPausesConclusion({ pauses: [], ...loaded, ...over });
		expect(result.tone).toBe('unknown');
		expect(result.nothingToList).toBe(false);
	});

	it('sin pausas registradas no hay nada que listar', () => {
		const result = buildDomainPausesConclusion({ pauses: [], ...loaded });
		expect(result.tone).toBe('ok');
		expect(result.nothingToList).toBe(true);
	});

	it('con solo liberadas está en orden pero conserva el histórico', () => {
		const result = buildDomainPausesConclusion({ pauses: [pause('gmail.com', false)], ...loaded });
		expect(result.tone).toBe('ok');
		expect(result.nothingToList).toBe(false);
		expect(result.explanation).toContain('1 pausa liberada');
	});

	it('nombra el proveedor pausado y escala desde tres', () => {
		const one = buildDomainPausesConclusion({ pauses: [pause('gmail.com')], ...loaded });
		expect(one.tone).toBe('warn');
		expect(one.conclusion).toBe('Los envíos a gmail.com están pausados');

		const pauses = [pause('a.com'), pause('b.com'), pause('c.com')];
		expect(buildDomainPausesConclusion({ pauses, ...loaded }).tone).toBe('critical');
	});
});
