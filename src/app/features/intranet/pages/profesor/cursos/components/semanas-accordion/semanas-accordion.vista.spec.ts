import { describe, expect, it } from 'vitest';
import type { CursoContenidoSemanaDto } from '@features/intranet/pages/profesor/models';
import { entregasPorcentaje, filtrarSemanas, proyectarVistaEstudiante } from './semanas-accordion.helpers';

const archivo = (id: number, nombre: string, publicado?: boolean) =>
	({ id, nombreArchivo: nombre, urlArchivo: '', tipoArchivo: null, tamanoBytes: null, fechaReg: '', publicado }) as never;
const tarea = (id: number, titulo: string, extra: object = {}) =>
	({ id, titulo, descripcion: null, fechaLimite: null, esGrupal: false, fechaReg: '', archivos: [], ...extra }) as never;
const semana = (id: number, extra: Partial<CursoContenidoSemanaDto> = {}): CursoContenidoSemanaDto => ({
	id,
	numeroSemana: id,
	titulo: null,
	descripcion: null,
	mensajeDocente: null,
	archivos: [],
	tareas: [],
	...extra,
});

describe('proyectarVistaEstudiante', () => {
	it('drops draft weeks, files, tasks and task files; a missing flag counts as published', () => {
		const entrada = [
			semana(1, {
				archivos: [archivo(1, 'a.pdf'), archivo(2, 'borrador.pdf', false)],
				tareas: [tarea(1, 'T1', { archivos: [archivo(3, 'x', true), archivo(4, 'y', false)] }), tarea(2, 'T2', { publicado: false })],
			}),
			semana(2, { publicado: false }),
		];

		const vista = proyectarVistaEstudiante(entrada);

		expect(vista.map((s) => s.id)).toEqual([1]);
		expect(vista[0].archivos.map((a) => a.id)).toEqual([1]);
		expect(vista[0].tareas.map((t) => t.id)).toEqual([1]);
		expect(vista[0].tareas[0].archivos.map((a) => a.id)).toEqual([3]);
	});

	it('does not mutate the teacher data', () => {
		const entrada = [semana(1, { archivos: [archivo(2, 'b', false)] })];
		proyectarVistaEstudiante(entrada);
		expect(entrada[0].archivos).toHaveLength(1);
	});
});

describe('filtrarSemanas', () => {
	const semanas = [
		semana(1, { titulo: 'Fracciones', archivos: [archivo(1, 'guia.pdf')] }),
		semana(2, { tareas: [tarea(1, 'Práctica de álgebra')] }),
	];

	it('returns everything for a blank query', () => {
		expect(filtrarSemanas(semanas, '   ')).toHaveLength(2);
	});

	it.each([
		['semana 2', [2]],
		['fracc', [1]],
		['GUIA', [1]],
		['álgebra', [2]],
		['nada', []],
	])('matches «%s»', (consulta, ids) => {
		expect(filtrarSemanas(semanas, consulta).map((s) => s.id)).toEqual(ids);
	});
});

describe('entregasPorcentaje', () => {
	it('uses the server counts and caps at 100', () => {
		expect(entregasPorcentaje(8, 3)).toBe(38);
		expect(entregasPorcentaje(2, 5)).toBe(100);
	});

	it('is null when the server did not send the counts', () => {
		expect(entregasPorcentaje(0, 0)).toBeNull();
		expect(entregasPorcentaje(undefined, 3)).toBeNull();
		expect(entregasPorcentaje(8, null)).toBeNull();
	});
});
