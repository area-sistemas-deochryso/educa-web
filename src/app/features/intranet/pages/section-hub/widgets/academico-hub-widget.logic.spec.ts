import { describe, expect, it } from 'vitest';

import type { HorarioResponseDto, SalonAdminListDto } from '@data/models';
import type { ReporteRendimientoDto } from '../../admin/admin-rendimiento/models';
import {
	EMPTY_ACADEMICO_DATA,
	buildDesvios,
	buildEstudiantesPorGrado,
	buildSalonesSegments,
	countHorariosSinProfesor,
	countSalonesSinHorario,
	mapAtencion,
	mapKpis,
	summarizePerformance,
} from './academico-hub-widget.logic';

const salon = (id: number, estado = true) => ({ id, estado }) as SalonAdminListDto;
const horario = (salonId: number, profesorId: number | null, estado = true) => ({ salonId, profesorId, estado }) as HorarioResponseDto;
const curso = (n: number, outlier: number | null): ReporteRendimientoDto => ({
	cursoContenidoId: n,
	cursoNombre: `C${n}`,
	salonDescripcion: 'S',
	periodos: [
		{ periodoId: 1, periodoNombre: 'I', periodoOrden: 1, promedioCurso: 14, totalEstudiantesConNota: 10, outlierVsPeriodoAnterior: outlier, outlierVsAnioAnterior: null },
	],
});

describe('academico-hub-widget.logic', () => {
	it('counts active salones without any active horario', () => {
		const n = countSalonesSinHorario([salon(1), salon(2), salon(3, false)], [horario(1, 5), horario(2, null, false)]);
		expect(n).toBe(1);
	});

	it('counts active horarios without profesor', () => {
		expect(countHorariosSinProfesor([horario(1, null), horario(1, 3), horario(2, null, false)])).toBe(1);
	});

	it('summarizes performance with the largest deviation first', () => {
		const r = summarizePerformance([curso(1, 0.5), curso(2, -3), curso(3, null)]);
		expect(r).toEqual({ fuera: 2, peor: 'C2 · S' });
		expect(summarizePerformance([curso(1, null)])).toEqual({ fuera: 0, peor: null });
	});

	it('omits KPIs whose source is missing', () => {
		expect(mapKpis(EMPTY_ACADEMICO_DATA)).toEqual([]);
		const kpis = mapKpis({ ...EMPTY_ACADEMICO_DATA, cursosActivos: 12, cursosFueraDeRango: 0 });
		expect(kpis.map((k) => k.id)).toEqual(['cursos', 'rendimiento']);
		expect(kpis[1].tone).toBe('success');
	});

	it('builds attention rows only for non-zero issues', () => {
		expect(mapAtencion({ ...EMPTY_ACADEMICO_DATA, salonesSinHorario: 0, horariosSinProfesor: 0 })).toEqual([]);
		const filas = mapAtencion({ ...EMPTY_ACADEMICO_DATA, salonesSinHorario: 1, cursosFueraDeRango: 2, peorCurso: 'C2 · S' });
		expect(filas.map((f) => f.id)).toEqual(['salones-sin-horario', 'rendimiento']);
		expect(filas[0].texto).toContain('1 salón activo sin horario');
		expect(filas[1].texto).toContain('mayor desvío: C2 · S');
	});

	it('builds the salones donut segments and hides it without data', () => {
		expect(buildSalonesSegments(10, 3).map((x) => x.value)).toEqual([7, 3]);
		expect(buildSalonesSegments(4, 0)).toHaveLength(1);
		expect(buildSalonesSegments(0, 0)).toEqual([]);
		expect(buildSalonesSegments(null, 1)).toEqual([]);
	});

	it('groups students by grado in order', () => {
		const s = (grado: string, gradoOrden: number, totalEstudiantes: number) => ({ id: 1, estado: true, grado, gradoOrden, totalEstudiantes }) as SalonAdminListDto;
		const r = buildEstudiantesPorGrado([s('2do', 2, 10), s('1ro', 1, 5), s('1ro', 1, 7), s('3ro', 3, 0)]);
		expect(r.map((x) => [x.label, x.value])).toEqual([['1ro', 12], ['2do', 10]]);
	});

	it('lists the courses with the largest deviation', () => {
		const r = buildDesvios([curso(1, 0.5), curso(2, -3), curso(3, null)]);
		expect(r[0].label).toBe('C2 · S');
		expect(r[0].tone).toBe('danger');
		expect(buildDesvios([curso(1, null)])).toEqual([]);
	});
});
