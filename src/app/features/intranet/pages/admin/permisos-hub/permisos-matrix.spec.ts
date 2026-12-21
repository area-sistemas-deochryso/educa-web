import { describe, expect, it } from 'vitest';

import type { CapabilityCatalogItem, RolCapabilityMatrixRow } from '@core/services';

import { buildPermisosMatrix, countCeldasSinAcceso, modulosSinRol } from './permisos-matrix';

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
const catalog = [cap(1, 'admin'), cap(2, 'admin'), cap(3, 'profesor')];
// #endregion

describe('buildPermisosMatrix', () => {
	it('ordena y capitaliza los módulos', () => {
		expect(buildPermisosMatrix(catalog, []).modulos).toEqual(['Admin', 'Profesor']);
	});

	it('clasifica cada celda en none, partial o full', () => {
		const { rows } = buildPermisosMatrix(catalog, [row(1, 'Director', [1, 3]), row(2, 'Promotor', [])]);
		expect(rows[0].cells.map((c) => [c.granted, c.total, c.state])).toEqual([
			[1, 2, 'partial'],
			[1, 1, 'full'],
		]);
		expect(rows[1].cells.every((c) => c.state === 'none')).toBe(true);
	});

	it('ignora ids del rol que ya no están en el catálogo', () => {
		const { rows } = buildPermisosMatrix(catalog, [row(1, 'Director', [99])]);
		expect(rows[0].cells.every((c) => c.granted === 0)).toBe(true);
	});

	it('une módulos que solo difieren en la capitalización', () => {
		const { modulos } = buildPermisosMatrix([cap(1, 'admin'), cap(2, 'Admin')], []);
		expect(modulos).toEqual(['Admin']);
	});

	it('une módulos que solo difieren en la tilde y suma sus capabilities', () => {
		const m = buildPermisosMatrix([cap(1, 'Academico'), cap(2, 'Académico')], [{ rolId: 1, rolNombre: 'R', capabilityIds: [1] }]);
		expect(m.modulos).toEqual(['Académico']);
		expect(m.rows[0].cells[0]).toMatchObject({ granted: 1, total: 2, state: 'partial' });
	});
});

describe('modulosSinRol', () => {
	it('lista los módulos donde ningún rol tiene capabilities', () => {
		const m = buildPermisosMatrix(catalog, [row(1, 'Director', [1]), row(2, 'Promotor', [2])]);
		expect(modulosSinRol(m)).toEqual(['Profesor']);
	});

	it('sin roles no afirma nada', () => {
		expect(modulosSinRol(buildPermisosMatrix(catalog, []))).toEqual([]);
	});
});

describe('countCeldasSinAcceso', () => {
	it('cuenta las celdas rol x módulo vacías', () => {
		const m = buildPermisosMatrix(catalog, [row(1, 'Director', [1]), row(2, 'Promotor', [])]);
		expect(countCeldasSinAcceso(m)).toBe(3);
	});
});
