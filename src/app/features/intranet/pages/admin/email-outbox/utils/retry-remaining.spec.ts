import { describe, expect, it } from 'vitest';

import { retryRemaining } from './retry-remaining';

describe('retryRemaining', () => {
	const now = new Date('2026-05-01T10:00:00');

	it('expresa minutos, horas y días restantes', () => {
		expect(retryRemaining('2026-05-01T10:15:00', now)).toBe('en 15 min');
		expect(retryRemaining('2026-05-01T13:20:00', now)).toBe('en 3 h 20 min');
		expect(retryRemaining('2026-05-03T13:00:00', now)).toBe('en 2 d 3 h');
	});

	it('marca como disponible lo vencido y devuelve null sin fecha', () => {
		expect(retryRemaining('2026-05-01T09:00:00', now)).toBe('ya disponible');
		expect(retryRemaining(null, now)).toBeNull();
		expect(retryRemaining('no-es-fecha', now)).toBeNull();
	});
});
