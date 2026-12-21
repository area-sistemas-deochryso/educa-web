import { describe, expect, it } from 'vitest';

import { buildAuditoriaConclusion } from './auditoria-correos.conclusion';

const stats = { total: 0, estudiantes: 0, apoderados: 0, profesores: 0 };
const loaded = { ready: true, loading: false, failed: false };

describe('buildAuditoriaConclusion', () => {
	it.each([{ failed: true }, { ready: false }, { loading: true }])('sin respuesta no afirma nada: %o', (over) => {
		expect(buildAuditoriaConclusion({ stats, ...loaded, ...over }).tone).toBe('unknown');
	});

	it('sin inválidos está en orden', () => {
		expect(buildAuditoriaConclusion({ stats, ...loaded }).tone).toBe('ok');
	});

	it('con inválidos dice cuántos y omite los grupos en cero', () => {
		const result = buildAuditoriaConclusion({ stats: { ...stats, total: 2, profesores: 2 }, ...loaded });
		expect(result.conclusion).toBe('2 correos inválidos por corregir');
		expect(result.explanation).toContain('(profesores: 2)');
	});
});
