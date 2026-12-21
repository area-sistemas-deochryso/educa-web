import { describe, expect, it } from 'vitest';

import { buildFeedbackConclusion } from './feedback-reports-conclusion';

const stats = { total: 4, nuevos: 0, enProgreso: 0, resueltos: 3, descartados: 1 };

describe('buildFeedbackConclusion', () => {
	it('sin datos si las estadísticas fallaron, aunque queden las anteriores', () => {
		expect(buildFeedbackConclusion(stats, true, true).tone).toBe('unknown');
		expect(buildFeedbackConclusion(null, true, false).tone).toBe('unknown');
	});

	it('pide revisar cuando hay nuevos', () => {
		const result = buildFeedbackConclusion({ ...stats, total: 5, nuevos: 1 }, true, false);
		expect(result.tone).toBe('warn');
		expect(result.hasNew).toBe(true);
		expect(result.conclusion).toBe('Hay 1 reporte sin revisar');
	});

	it('cuenta los revisados como abiertos', () => {
		const result = buildFeedbackConclusion({ ...stats, total: 6 }, true, false);
		expect(result.tone).toBe('neutral');
		expect(result.conclusion).toContain('2 reportes siguen abiertos');
	});

	it('en orden solo cuando todo está cerrado', () => {
		expect(buildFeedbackConclusion(stats, true, false).tone).toBe('ok');
	});
});
