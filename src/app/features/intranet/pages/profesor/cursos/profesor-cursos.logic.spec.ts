import { describe, expect, it } from 'vitest';
import type { CursoHubPairGroup } from '@intranet-shared/helpers';
import type { HorarioProfesorDto } from '../models';
import {
	filtrarPorDia,
	opcionesDia,
	progresoPar,
	rejillaSemana,
	resumenCursos,
	textoMostrando,
} from './profesor-cursos.logic';

function h(over: Partial<HorarioProfesorDto>): HorarioProfesorDto {
	return {
		id: 1,
		diaSemana: 1,
		diaSemanaDescripcion: 'Lunes',
		horaInicio: '08:00',
		horaFin: '09:30',
		estado: true,
		salonId: 10,
		salonDescripcion: '3ro A',
		cursoId: 100,
		cursoNombre: 'Arte',
		profesorId: 1,
		profesorNombreCompleto: null,
		cantidadEstudiantes: 24,
		contenidoResumen: { numeroSemanas: 41, semanasConMaterial: 3 },
		...over,
	};
}

describe('resumenCursos', () => {
	it('counts distinct course-classroom pairs, weekly classes and classes without content', () => {
		const horarios = [
			h({ id: 1 }),
			h({ id: 2, diaSemana: 4, diaSemanaDescripcion: 'Jueves' }),
			h({ id: 3, cursoId: 101, contenidoResumen: undefined }),
		];
		expect(resumenCursos(horarios)).toEqual({
			cursos: 2,
			clasesPorSemana: 3,
			estudiantes: 24,
			clasesSinContenido: 1,
		});
	});

	it('does not count a classroom twice when it shares several courses, but sums distinct classrooms', () => {
		const horarios = [h({ id: 1 }), h({ id: 2, cursoId: 101 }), h({ id: 3, salonId: 11, cantidadEstudiantes: 20 })];
		expect(resumenCursos(horarios).estudiantes).toBe(44);
	});

	it('is all zeros without schedules', () => {
		expect(resumenCursos([])).toEqual({ cursos: 0, clasesPorSemana: 0, estudiantes: 0, clasesSinContenido: 0 });
	});
});

describe('opcionesDia', () => {
	const horarios = [
		h({ id: 1 }),
		h({ id: 2, cursoId: 101, diaSemana: 2, diaSemanaDescripcion: 'Martes', momentoHoy: 'proxima' }),
		h({ id: 3, diaSemana: 2, diaSemanaDescripcion: 'Martes', momentoHoy: 'terminada' }),
	];

	it('puts «Todos» first and one option per day with classes, in week order', () => {
		const o = opcionesDia(horarios);
		expect(o.map((x) => [x.etiqueta, x.cantidad])).toEqual([
			['Todos', 2],
			['Lunes', 1],
			['Martes', 2],
		]);
	});

	it('marks today only from the server moment, never from the browser clock', () => {
		const o = opcionesDia(horarios);
		expect(o.find((x) => x.etiqueta === 'Martes')?.esHoy).toBe(true);
		expect(o.find((x) => x.etiqueta === 'Lunes')?.esHoy).toBe(false);
	});

	it('marks no day when the server sends no moment', () => {
		expect(opcionesDia([h({})]).some((x) => x.esHoy)).toBe(false);
	});

	it('prefers the server flag tieneClaseHoy over the moment', () => {
		const o = opcionesDia([
			h({ id: 1, diaSemana: 3, diaSemanaDescripcion: 'Miércoles', tieneClaseHoy: true }),
			h({ id: 2, diaSemana: 4, diaSemanaDescripcion: 'Jueves', tieneClaseHoy: false, momentoHoy: 'proxima' }),
		]);
		expect(o.find((x) => x.etiqueta === 'Miércoles')?.esHoy).toBe(true);
		expect(o.find((x) => x.etiqueta === 'Jueves')?.esHoy).toBe(false);
	});
});

describe('progresoPar', () => {
	const grupo = (...slots: Partial<HorarioProfesorDto>[]) =>
		({ slots: slots.map((o) => h(o)) }) as unknown as CursoHubPairGroup;
	const resumen = (done: number, total: number) =>
		({ contenidoResumen: { semanasConMaterial: done, numeroSemanas: total } }) as Partial<HorarioProfesorDto>;

	it('uses the most advanced slot of the pair', () => {
		expect(progresoPar(grupo(resumen(3, 41), resumen(5, 41)))).toEqual({ hecho: 5, total: 41, porcentaje: (5 / 41) * 100 });
	});

	it('returns null when no slot has a content summary', () => {
		expect(progresoPar(grupo({ contenidoResumen: undefined }))).toBeNull();
	});
});

describe('filtrarPorDia', () => {
	const grupo = (key: string, slots: HorarioProfesorDto[]) => ({ key, slots }) as unknown as CursoHubPairGroup;
	const a = grupo('a', [h({ horaInicio: '11:00' })]);
	const b = grupo('b', [h({ horaInicio: '08:00' }), h({ diaSemana: 3 })]);
	const c = grupo('c', [h({ diaSemana: 3 })]);

	it('keeps every group, in the same order, without a day', () => {
		expect(filtrarPorDia([a, b, c], null).map((g) => g.key)).toEqual(['a', 'b', 'c']);
	});

	it('keeps only groups with a class that day, ordered by that class start time', () => {
		expect(filtrarPorDia([a, b, c], 1).map((g) => g.key)).toEqual(['b', 'a']);
	});

	it('returns nothing for a day without classes', () => {
		expect(filtrarPorDia([a, b, c], 5)).toEqual([]);
	});
});

describe('textoMostrando', () => {
	it('says all courses without a day and the order with one', () => {
		expect(textoMostrando(14, 14, null)).toBe('Mostrando los 14 cursos');
		expect(textoMostrando(1, 1, null)).toBe('Mostrando el curso');
		expect(textoMostrando(5, 14, 2)).toBe('Mostrando 5 de 14 cursos, en orden de hora');
	});
});

describe('rejillaSemana', () => {
	it('is empty without schedules', () => {
		expect(rejillaSemana([])).toEqual({ horas: [], dias: [] });
	});

	it('covers the hours from the first class start to the last class end', () => {
		const r = rejillaSemana([h({ horaInicio: '08:00', horaFin: '09:30' }), h({ id: 2, horaInicio: '13:10', horaFin: '14:00' })]);
		expect(r.horas).toEqual([8, 9, 10, 11, 12, 13]);
	});

	it('places each block by minutes from the grid start and orders them by time', () => {
		const r = rejillaSemana([
			h({ id: 1, horaInicio: '09:30', horaFin: '11:00' }),
			h({ id: 2, horaInicio: '08:00', horaFin: '09:30' }),
		]);
		const lunes = r.dias[0];
		expect(lunes.bloques.map((b) => [b.horario.id, b.desdeMin, b.duracionMin])).toEqual([
			[2, 0, 90],
			[1, 90, 90],
		]);
	});

	it('flags the day with the server moment as today', () => {
		const r = rejillaSemana([h({}), h({ id: 2, diaSemana: 2, diaSemanaDescripcion: 'Martes', momentoHoy: 'en_curso' })]);
		expect(r.dias.map((d) => [d.etiqueta, d.esHoy])).toEqual([
			['Lunes', false],
			['Martes', true],
		]);
	});
});
