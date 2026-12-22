import { describe, expect, it } from 'vitest';

import type { SalonListDto } from '@features/intranet/pages/admin/schedules/models/salon.interface';
import { buildSalonTree, defaultYear, listSedes, listYears, salonLabel } from './salon-picker.logic';

function salon(id: number, sedeId: number, sede: string, gradoId: number, grado: string, orden: number, seccion: string): SalonListDto {
	return {
		salonId: id,
		sedeId,
		sede,
		gradoId,
		grado,
		gradoOrden: orden,
		seccion,
		seccionId: id,
		nombreSalon: '',
		anio: 2026,
		estado: true,
		totalProfesores: 0,
		totalEstudiantes: 10,
		tutorNombre: null,
	};
}

const data = [
	salon(1, 1, 'Principal', 10, '2.º Primaria', 2, 'B'),
	salon(2, 1, 'Principal', 10, '2.º Primaria', 2, 'A'),
	salon(3, 1, 'Principal', 9, '1.º Primaria', 1, 'A'),
	salon(4, 2, 'Anexo', 9, '1.º Primaria', 1, 'A'),
];

describe('salon-picker.logic', () => {
	it('groups sede → grado → sección and sorts them', () => {
		const tree = buildSalonTree(data, null);
		expect(tree.map((s) => s.sede)).toEqual(['Anexo', 'Principal']);
		const principal = tree[1];
		expect(principal.grades.map((g) => g.grado)).toEqual(['1.º Primaria', '2.º Primaria']);
		expect(principal.grades[1].sections.map((s) => s.seccion)).toEqual(['A', 'B']);
	});

	it('filters by sede', () => {
		expect(buildSalonTree(data, 2).map((s) => s.sede)).toEqual(['Anexo']);
	});

	it('lists sedes and builds the trigger label', () => {
		expect(listSedes(data).map((s) => s.sede)).toEqual(['Anexo', 'Principal']);
		expect(salonLabel(data, null)).toBe('Todos los salones');
		expect(salonLabel(data, 2)).toBe('2.º Primaria A · Principal');
		expect(salonLabel(data.filter((d) => d.sedeId === 1), 2)).toBe('2.º Primaria A');
	});

	it('filters by year and picks the newest or the selected salon year', () => {
		const withOld = [...data, { ...salon(9, 1, 'Principal', 9, '1.º Primaria', 1, 'A'), anio: 2025 }];
		expect(listYears(withOld)).toEqual([2026, 2025]);
		expect(defaultYear(withOld, null, 2026)).toBe(2026);
		expect(defaultYear([...withOld, { ...salon(10, 1, 'Principal', 9, '1.º Primaria', 1, 'C'), anio: 2029 }], null, 2026)).toBe(2026);
		expect(defaultYear(withOld, 9)).toBe(2025);
		const tree = buildSalonTree(withOld, 1, 2025);
		expect(tree[0].grades[0].sections.map((x) => x.salonId)).toEqual([9]);
		expect(salonLabel(withOld, 9)).toBe('1.º Primaria A · Principal · 2025');
	});
});
