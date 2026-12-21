import { describe, expect, it } from 'vitest';

import type { EmailQuarantineListaDto } from '@data/models';

import { buildQuarantineConclusion, QuarantineConclusionInput } from './quarantine-conclusion';

const item = (id: number, retryAfter: string) =>
	({ id, destinatario: `d${id}@x.com`, retryAfter, estado: true }) as EmailQuarantineListaDto;

const build = (overrides: Partial<QuarantineConclusionInput> = {}) =>
	buildQuarantineConclusion({
		loading: false,
		failed: false,
		estadisticas: { total: 2, activas: 2, liberadas: 0 },
		filterEstado: 'activa',
		narrowed: false,
		items: [item(1, '2026-05-02T10:00:00'), item(2, '2026-05-01T12:00:00')],
		now: new Date('2026-05-01T10:00:00'),
		...overrides,
	});

describe('buildQuarantineConclusion', () => {
	it('sin dato nunca dice que está en orden', () => {
		expect(build({ failed: true })).toMatchObject({ tone: 'unknown', action: 'retry' });
		expect(build({ estadisticas: null }).tone).toBe('unknown');
	});

	it('dice cuánto falta para el reintento más próximo', () => {
		const result = build();

		expect(result.conclusion).toBe('2 cuarentenas activas');
		expect(result.explanation).toBe('El reintento más próximo es en 2 h: d2@x.com.');
		expect(result.next?.id).toBe(2);
	});

	it('con más resultados que la página aclara el alcance', () => {
		const result = build({ estadisticas: { total: 30, activas: 30, liberadas: 0 } });

		expect(result.explanation).toContain('de esta página');
	});

	it('cero activas sin filtros está en orden', () => {
		expect(build({ estadisticas: { total: 0, activas: 0, liberadas: 0 }, items: [] }).tone).toBe('ok');
	});
});
