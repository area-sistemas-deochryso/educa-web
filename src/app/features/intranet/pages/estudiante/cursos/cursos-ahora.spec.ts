import { describe, expect, it } from 'vitest';
import { ahoraEscolar } from './cursos-ahora';

describe('ahoraEscolar', () => {
	it('pasa un instante UTC a la hora de Lima', () => {
		// Lunes 2026-12-14 15:30 UTC = 10:30 en Lima.
		expect(ahoraEscolar(Date.UTC(2026, 11, 14, 15, 30))).toEqual({ dia: 1, minutos: 10 * 60 + 30 });
	});

	it('el día lo decide Lima, no UTC: 02:00 UTC del martes sigue siendo lunes 21:00', () => {
		expect(ahoraEscolar(Date.UTC(2026, 11, 15, 2, 0))).toEqual({ dia: 1, minutos: 21 * 60 });
	});

	it('el domingo es 7', () => {
		expect(ahoraEscolar(Date.UTC(2026, 11, 20, 18, 0))?.dia).toBe(7);
	});

	it('un instante inválido no inventa una hora', () => {
		expect(ahoraEscolar(Number.NaN)).toBeNull();
	});
});
