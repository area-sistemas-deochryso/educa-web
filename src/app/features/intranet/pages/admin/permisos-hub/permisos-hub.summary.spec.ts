import { describe, expect, it } from 'vitest';

import type { CapabilityCatalogItem, RolCapabilityMatrixRow } from '@core/services';

import { buildConclusion, buildStats } from './permisos-hub.summary';

// #region Helpers
const cap = (id: number, modulo: string): CapabilityCatalogItem => ({
	id,
	codigo: `CAP_${id}`,
	nombre: `Cap ${id}`,
	modulo,
	orden: id,
	estado: true,
});
const row = (rolId: number, rolNombre: string, capabilityIds: number[]): RolCapabilityMatrixRow => ({
	rolId,
	rolNombre,
	capabilityIds,
});
// #endregion

describe('buildStats', () => {
	it('cuenta roles, capabilities y módulos distintos', () => {
		const stats = buildStats([cap(1, 'a'), cap(2, 'a'), cap(3, 'b')], [row(1, 'Director', [1, 2])]);
		expect(stats).toMatchObject({ roles: 1, capabilities: 3, modulos: 2 });
	});

	it('lista los módulos sin ningún rol con acceso', () => {
		const stats = buildStats([cap(1, 'a'), cap(2, 'b')], [row(1, 'Director', [1])]);
		expect(stats.modulosSinRol).toEqual(['B']);
	});

	it('cuenta las combinaciones rol-módulo sin acceso', () => {
		const stats = buildStats([cap(1, 'a'), cap(2, 'b')], [row(1, 'Director', [1, 2]), row(2, 'Profesor', [1])]);
		expect(stats.celdasSinAcceso).toBe(1);
	});

	it('lista los roles sin capabilities', () => {
		const stats = buildStats([cap(1, 'a')], [row(1, 'Director', [1]), row(2, 'Promotor', [])]);
		expect(stats.rolesSinCapabilities).toEqual(['Promotor']);
	});
});

describe('buildConclusion', () => {
	it('cargando o sin dato es unknown, nunca ok (INV-S07)', () => {
		expect(buildConclusion(null, true).tone).toBe('unknown');
		expect(buildConclusion(null, false).tone).toBe('unknown');
	});

	it('avisa y manda a Roles cuando hay roles sin capabilities', () => {
		const stats = buildStats([cap(1, 'a')], [row(1, 'Promotor', [])]);
		const result = buildConclusion(stats, false);
		expect(result.tone).toBe('warn');
		expect(result.conclusion).toBe('1 rol sin capabilities');
		expect(result.actionSection).toBe('roles');
	});

	it('resume los roles que sobran cuando son más de tres', () => {
		const rows = ['A', 'B', 'C', 'D'].map((n, i) => row(i, n, []));
		const result = buildConclusion(buildStats([cap(1, 'a')], rows), false);
		expect(result.conclusion).toBe('4 roles sin capabilities');
		expect(result.explanation).toContain('y 1 más');
	});

	it('avisa de los módulos que ningún rol puede usar', () => {
		const stats = buildStats([cap(1, 'a'), cap(2, 'b')], [row(1, 'Director', [1])]);
		const result = buildConclusion(stats, false);
		expect(result.tone).toBe('warn');
		expect(result.conclusion).toBe('1 módulo sin ningún rol con acceso');
		expect(result.explanation).toContain('B');
		expect(result.actionSection).toBe('roles');
	});

	it('menciona los roles sin acceso a un módulo cuando todo lo demás está en orden', () => {
		const stats = buildStats([cap(1, 'a'), cap(2, 'b')], [row(1, 'Director', [1, 2]), row(2, 'Profesor', [1])]);
		const result = buildConclusion(stats, false);
		expect(result.tone).toBe('ok');
		expect(result.explanation).toContain('1 combinación rol-módulo sin acceso');
	});

	it('está en orden cuando todos los roles tienen capabilities', () => {
		const stats = buildStats([cap(1, 'a'), cap(2, 'b')], [row(1, 'Director', [1, 2])]);
		const result = buildConclusion(stats, false);
		expect(result.tone).toBe('ok');
		expect(result.actionSection).toBeNull();
	});
});
