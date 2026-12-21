import { describe, expect, it } from 'vitest';

import type { ErrorGroupLista } from '../models';
import { ErrorGroupsConclusionInput, buildErrorGroupsConclusion, pickMostUrgent } from './error-groups-conclusion';

function group(overrides: Partial<ErrorGroupLista> = {}): ErrorGroupLista {
	return {
		id: 1,
		severidad: 'ERROR',
		estado: 'NUEVO',
		mensajeRepresentativo: 'Fallo de prueba',
		contadorTotal: 1,
		contadorPostResolucion: 0,
		ultimaFecha: '2026-01-01T00:00:00',
		...overrides,
	} as ErrorGroupLista;
}

function input(overrides: Partial<ErrorGroupsConclusionInput> = {}): ErrorGroupsConclusionInput {
	return { ready: true, loading: false, failed: false, items: [], total: 0, page: 1, filtered: false, ...overrides };
}

describe('buildErrorGroupsConclusion', () => {
	it('sin datos cuando la carga falló, aunque haya una lista anterior', () => {
		const result = buildErrorGroupsConclusion(input({ failed: true, items: [group()] }));
		expect(result.tone).toBe('unknown');
		expect(result.urgent).toBeNull();
	});

	it('cuenta los críticos y aclara que es la página cuando hay más', () => {
		const result = buildErrorGroupsConclusion(
			input({ items: [group({ severidad: 'CRITICAL' }), group({ id: 2 })], total: 98 }),
		);
		expect(result.tone).toBe('critical');
		expect(result.conclusion).toBe('1 error crítico pendiente en esta página');
		expect(result.explanation).toContain('98 grupos en total');
	});

	it('afirma «en orden» solo con la lista completa y sin filtros', () => {
		const items = [group({ estado: 'RESUELTO' })];
		expect(buildErrorGroupsConclusion(input({ items, total: 1 })).tone).toBe('ok');
		expect(buildErrorGroupsConclusion(input({ items, total: 1, filtered: true })).tone).toBe('neutral');
		expect(buildErrorGroupsConclusion(input({ items, total: 40 })).tone).toBe('neutral');
		expect(buildErrorGroupsConclusion(input({ items, total: null })).tone).toBe('neutral');
	});
});

describe('pickMostUrgent', () => {
	it('prioriza severidad y omite ignorados', () => {
		const picked = pickMostUrgent([
			group({ id: 1, severidad: 'CRITICAL', estado: 'IGNORADO' }),
			group({ id: 2, severidad: 'WARNING', contadorTotal: 50 }),
			group({ id: 3, severidad: 'ERROR' }),
		]);
		expect(picked?.id).toBe(3);
	});

	it('incluye un resuelto que volvió a ocurrir', () => {
		expect(pickMostUrgent([group({ estado: 'RESUELTO', contadorPostResolucion: 2 })])).not.toBeNull();
	});
});
