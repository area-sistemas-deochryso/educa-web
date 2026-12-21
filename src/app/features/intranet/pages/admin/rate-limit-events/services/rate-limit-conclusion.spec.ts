import { describe, expect, it } from 'vitest';

import type { RateLimitStats } from '../models';
import { buildRateLimitConclusion } from './rate-limit-conclusion';

const stats: RateLimitStats = {
	horas: 24,
	desde: '2026-04-20T10:00:00',
	total: 0,
	totalRechazados: 0,
	topRoles: [],
	topEndpoints: [],
};

describe('buildRateLimitConclusion', () => {
	it('sin datos cuando no hay resumen o se está consultando', () => {
		expect(buildRateLimitConclusion(null, false).tone).toBe('unknown');
		expect(buildRateLimitConclusion(stats, true).tone).toBe('unknown');
	});

	it('en orden sin rechazos en la ventana, diciendo el período', () => {
		const result = buildRateLimitConclusion(stats, false);
		expect(result.tone).toBe('ok');
		expect(result.conclusion).toBe('Sin rechazos en las últimas 24 horas');
	});

	it('nombra el endpoint con más rechazos y sube a urgente por volumen', () => {
		const topEndpoints = [
			{ key: '/a', total: 90, rechazados: 10 },
			{ key: '/b', total: 80, rechazados: 60 },
		];
		const result = buildRateLimitConclusion({ ...stats, total: 170, totalRechazados: 70, topEndpoints }, false);
		expect(result.tone).toBe('critical');
		expect(result.explanation).toContain('/b (60)');
	});
});
