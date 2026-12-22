import { describe, expect, it } from 'vitest';

import type { CapabilityCatalogItem, RolCapabilityMatrixRow } from '@core/services';
import { buildPermisosWidgetSummary, countSinDescripcion } from './permisos-hub-widget.logic';

function cap(id: number, modulo: string, descripcion?: string): CapabilityCatalogItem {
	return { id, codigo: `C_${id}`, nombre: `Cap ${id}`, modulo, descripcion, orden: id, estado: true };
}

const catalog = [cap(1, 'Pagos', 'Gestiona pagos'), cap(2, 'Pagos', '  '), cap(3, 'Aula', undefined)];

function row(rolId: number, rolNombre: string, capabilityIds: number[]): RolCapabilityMatrixRow {
	return { rolId, rolNombre, capabilityIds } as RolCapabilityMatrixRow;
}

describe('permisos-hub-widget.logic', () => {
	it('counts blank and missing descriptions', () => {
		expect(countSinDescripcion(catalog)).toBe(2);
	});

	it('builds KPIs and attention rows for unconfigured roles', () => {
		const s = buildPermisosWidgetSummary(catalog, [row(1, 'Admin', [1, 2, 3]), row(2, 'Vacío', [])]);
		expect(s.kpis.map((k) => k.id)).toEqual(['roles-configurados', 'celdas-sin-acceso', 'sin-descripcion']);
		expect(s.kpis[0].valor).toBe('1');
		expect(s.kpis[0].tone).toBe('warn');
		expect(s.kpis[1].valor).toBe('2');
		expect(s.atencion.map((a) => a.id)).toEqual(['roles-sin-capabilities', 'sin-descripcion']);
		expect(s.atencion[0].texto).toContain('Vacío');
	});

	it('reports modules nobody can use', () => {
		const s = buildPermisosWidgetSummary(catalog, [row(1, 'Admin', [1, 2])]);
		expect(s.atencion.some((a) => a.id === 'modulos-sin-rol')).toBe(true);
	});

	it('has no attention rows when everything is configured and described', () => {
		const full = [cap(1, 'Pagos', 'a'), cap(2, 'Aula', 'b')];
		const s = buildPermisosWidgetSummary(full, [row(1, 'Admin', [1, 2])]);
		expect(s.atencion).toEqual([]);
		expect(s.kpis[0].tone).toBe('success');
		expect(s.kpis[2].tone).toBe('success');
	});
});
