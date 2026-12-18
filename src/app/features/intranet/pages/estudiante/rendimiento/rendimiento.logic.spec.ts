import { describe, expect, it } from 'vitest';

import type { ConfiguracionCalificacionListDto } from '@data/models';
import { casillaDe, casillasDe, hayNotaParcial, lineaDeDiferencias } from './rendimiento.logic';
import type { RendimientoCursoVm, RendimientoPeriodoEstudianteDto } from './services/estudiante-rendimiento.models';

const periodo = (parcial: Partial<RendimientoPeriodoEstudianteDto> = {}): RendimientoPeriodoEstudianteDto => ({
	periodoId: 1,
	periodoNombre: 'Bimestre 1',
	periodoOrden: 1,
	enCurso: false,
	promedio: 16,
	outlierVsPeriodoAnterior: null,
	outlierVsAnioAnterior: null,
	...parcial,
});

const curso = (periodos: RendimientoPeriodoEstudianteDto[], escala: ConfiguracionCalificacionListDto | null = null) =>
	({
		cursoContenidoId: 1,
		cursoNombre: 'Matemática',
		anio: 2026,
		periodos,
		sinPeriodosConfigurados: false,
		escala,
		puntosCalificados: periodos.filter((p) => p.promedio !== null).length,
	}) as RendimientoCursoVm;

const ESCALA_LITERAL = {
	tipoCalificacion: 'LITERAL',
	literales: [
		{ letra: 'C', descripcion: 'En inicio', notaMinima: 0, notaMaxima: 10.99, esAprobatoria: false, orden: 3 },
		{ letra: 'B', descripcion: 'En proceso', notaMinima: 11, notaMaxima: 13.99, esAprobatoria: true, orden: 2 },
		{ letra: 'A', descripcion: 'Logro esperado', notaMinima: 14, notaMaxima: 17.99, esAprobatoria: true, orden: 1 },
		{ letra: 'AD', descripcion: 'Logro destacado', notaMinima: 18, notaMaxima: 20, esAprobatoria: true, orden: 0 },
	],
} as unknown as ConfiguracionCalificacionListDto;

describe('rendimiento.logic', () => {
	describe('casillaDe', () => {
		it('bimestre sin nota: «Por venir» y sin valor', () => {
			const c = casillaDe(periodo({ promedio: null }), null);
			expect(c.rotulo).toBe('Por venir');
			expect(c.valor).toBeNull();
			expect(c.tono).toBe('neutral');
		});

		it('bimestre en curso con nota: «Parcial»; cerrado: «Final»', () => {
			expect(casillaDe(periodo({ enCurso: true }), null).rotulo).toBe('Parcial');
			expect(casillaDe(periodo({ enCurso: false }), null).rotulo).toBe('Final');
		});

		it('escala numérica: la nota con un decimal (INV-U06)', () => {
			expect(casillaDe(periodo({ promedio: 15.46 }), null).valor).toBe('15.5');
		});

		it('escala literal: la letra, no la nota (INV-U06)', () => {
			expect(casillaDe(periodo({ promedio: 18.4 }), ESCALA_LITERAL).valor).toBe('AD');
		});
	});

	describe('casillasDe', () => {
		it('ordena los bimestres por orden aunque lleguen desordenados', () => {
			const c = curso([
				periodo({ periodoNombre: 'Bimestre 2', periodoOrden: 2 }),
				periodo({ periodoNombre: 'Bimestre 1', periodoOrden: 1 }),
			]);
			expect(casillasDe(c).map((x) => x.nombre)).toEqual(['Bimestre 1', 'Bimestre 2']);
		});
	});

	describe('lineaDeDiferencias', () => {
		it('una línea con lo que dice el servidor, sin recalcular', () => {
			const c = curso([periodo({ outlierVsPeriodoAnterior: 0.8, outlierVsAnioAnterior: -1.5 })]);
			expect(lineaDeDiferencias(c)).toBe('+0.8 frente al bimestre anterior · -1.5 frente al año anterior');
		});

		it('sin diferencias o sin notas: no hay línea', () => {
			expect(lineaDeDiferencias(curso([periodo()]))).toBeNull();
			expect(lineaDeDiferencias(curso([periodo({ promedio: null })]))).toBeNull();
		});

		it('toma el último bimestre con nota', () => {
			const c = curso([
				periodo({ periodoOrden: 1, outlierVsPeriodoAnterior: 2 }),
				periodo({ periodoOrden: 2, outlierVsPeriodoAnterior: -1 }),
				periodo({ periodoOrden: 3, promedio: null }),
			]);
			expect(lineaDeDiferencias(c)).toBe('-1 frente al bimestre anterior');
		});
	});

	describe('hayNotaParcial', () => {
		it('solo cuenta bimestres en curso que ya tienen nota', () => {
			expect(hayNotaParcial([curso([periodo({ enCurso: true })])])).toBe(true);
			expect(hayNotaParcial([curso([periodo({ enCurso: true, promedio: null })])])).toBe(false);
			expect(hayNotaParcial([curso([periodo()])])).toBe(false);
		});
	});
});
