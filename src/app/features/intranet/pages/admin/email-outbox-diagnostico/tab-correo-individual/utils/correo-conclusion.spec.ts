import { describe, expect, it } from 'vitest';

import type { EmailDiagnosticoBlacklist, EmailDiagnosticoResumen } from '../models/correo-individual.models';

import { buildCorreoConclusion, CorreoConclusionInput } from './correo-conclusion';

const resumen = (overrides: Partial<EmailDiagnosticoResumen> = {}) =>
	({ totalIntentos: 3, enviados: 3, fallidos: 0, pendientes: 0, ...overrides }) as EmailDiagnosticoResumen;

const build = (overrides: Partial<CorreoConclusionInput> = {}) =>
	buildCorreoConclusion({ loading: false, failed: false, resumen: resumen(), blacklist: null, ...overrides });

describe('buildCorreoConclusion', () => {
	it('sin dato nunca dice que está en orden', () => {
		expect(build({ failed: true }).tone).toBe('unknown');
		expect(build({ resumen: null }).tone).toBe('unknown');
	});

	it('el bloqueo activo pesa más que los envíos', () => {
		expect(build({ blacklist: { estado: 'ACTIVO' } as EmailDiagnosticoBlacklist }).tone).toBe('critical');
	});

	it('avisa los fallidos y aprueba el historial limpio', () => {
		expect(build({ resumen: resumen({ fallidos: 2 }) }).conclusion).toBe('2 envíos fallidos a este correo');
		expect(build().tone).toBe('ok');
	});
});
