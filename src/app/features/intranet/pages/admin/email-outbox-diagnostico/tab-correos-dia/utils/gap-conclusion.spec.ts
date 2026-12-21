import { describe, expect, it } from 'vitest';

import type { DiagnosticoRazon, EntradaSinCorreoEnviado } from '../models/correos-dia.models';

import { buildGapConclusion, GapConclusionInput } from './gap-conclusion';

const row = (razon: DiagnosticoRazon) => ({ razon }) as EntradaSinCorreoEnviado;

const build = (overrides: Partial<GapConclusionInput> = {}) =>
	buildGapConclusion({ loading: false, failed: false, entradasMarcadas: 10, rows: [], ...overrides });

describe('buildGapConclusion', () => {
	it('sin dato nunca dice que está en orden', () => {
		expect(build({ loading: true }).tone).toBe('unknown');
		expect(build({ failed: true }).tone).toBe('unknown');
		expect(build({ entradasMarcadas: null }).tone).toBe('unknown');
	});

	it('distingue sin entradas de todo enviado', () => {
		expect(build({ entradasMarcadas: 0 }).tone).toBe('neutral');
		expect(build().tone).toBe('ok');
	});

	it('prioriza la causa que se puede reintentar', () => {
		const result = build({ rows: [row('SIN_CORREO'), row('FALLIDO')] });

		expect(result).toMatchObject({ tone: 'critical', cause: 'FALLIDO' });
		expect(result.conclusion).toBe('2 entradas sin correo enviado');
	});

	it('solo pendientes no es urgente', () => {
		expect(build({ rows: [row('PENDIENTE')] }).tone).toBe('warn');
	});
});
