import { describe, expect, it } from 'vitest';

import type { CapabilityCatalogItem, RolCapabilityMatrixRow } from '@core/services';
import { buildPermisosCharts, buildPermisosWidgetSummary, countSinDescripcion } from './permisos-hub-widget.logic';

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

	it('builds donut, heatmap and description progress', () => {
		const c = buildPermisosCharts(catalog, [row(1, 'Admin', [1, 2, 3]), row(2, 'Vacío', []), row(3, 'Parcial', [1])]);
		expect(c.donut?.map((d) => d.value)).toEqual([2, 1]);
		expect(c.donutTotal).toBe(3);
		expect(c.progress).toEqual({ value: 1, goal: 3 });
		expect(c.heatmap?.rows).toHaveLength(3);
		expect(c.heatmap?.rows[0].cells.every((x) => x.state === 'full')).toBe(true);
		expect(c.heatmap?.rows[1].cells.every((x) => x.state === 'none')).toBe(true);
		expect(c.heatmap?.rows[2].cells.some((x) => x.state === 'partial')).toBe(true);
	});

	it('hides charts without data and caps the heatmap size', () => {
		const empty = buildPermisosCharts([], []);
		expect(empty.donut).toBeNull();
		expect(empty.heatmap).toBeNull();
		expect(empty.progress).toBeNull();
		const caps = Array.from({ length: 12 }, (_, i) => cap(i + 1, `Mod ${i}`, 'd'));
		const rows = Array.from({ length: 10 }, (_, i) => row(i, `Rol ${i}`, [1]));
		const big = buildPermisosCharts(caps, rows).heatmap;
		expect(big?.rows).toHaveLength(8);
		expect(big?.modulos).toHaveLength(10);
		expect(big?.hiddenRoles).toBe(2);
		expect(big?.hiddenModulos).toBe(2);
	});
});
