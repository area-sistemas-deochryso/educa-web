import { describe, expect, it } from 'vitest';

import { EstudianteAsistencia, RevisionDiaSalon } from '@data/models';

import { classroomSegments, sortClassrooms, toStudentRow } from './classroom-panel.models';

function salon(salonId: number, sinRegistro: number): RevisionDiaSalon {
	return {
		salonId,
		nombreSalon: `Salón ${salonId}`,
		totalEstudiantes: 10,
		sinRegistro,
		presentes: 10 - sinRegistro,
		tardanzas: 0,
		faltas: sinRegistro,
		justificados: 0,
		pendientes: 0,
		cerrado: false,
		puedeCerrar: true,
		puedeReabrir: false,
		requiereObservacion: false,
	};
}

function student(estadoCodigo?: string, puedeJustificar = true): EstudianteAsistencia {
	const asistencias = estadoCodigo ? [{ estadoCodigo, puedeJustificar, horaEntrada: null, horaSalida: null }] : [];
	return { estudianteId: 1, dni: '00000001', nombreCompleto: 'Estudiante 01', asistencias } as unknown as EstudianteAsistencia;
}

describe('classroom-panel.models', () => {
	it('ordena por pendientes y, por grado, respeta el orden del servidor', () => {
		const salons = [salon(1, 0), salon(2, 5), salon(3, 2)];

		expect(sortClassrooms(salons, 'pending').map((s) => s.salonId)).toEqual([2, 3, 1]);
		expect(sortClassrooms(salons, 'grade').map((s) => s.salonId)).toEqual([1, 2, 3]);
	});

	it('la barra reparte los conteos del servidor, también «sin registro»', () => {
		expect(classroomSegments(salon(1, 3)).map((s) => s.value)).toEqual([7, 0, 3, 0, 0]);
	});

	it('quien no tiene fila se nombra como dice el servidor', () => {
		expect(toStudentRow(student(), 'F').status).toBe('absent');
		expect(toStudentRow(student(), '-').status).toBe('unregistered');
	});

	it('solo quien no asistió puede justificarse, y una justificada solo se quita', () => {
		expect(toStudentRow(student('A'), 'F').canJustify).toBe(false);
		expect(toStudentRow(student('F'), 'F').canJustify).toBe(true);
		expect(toStudentRow(student('T', false), 'F').canJustify).toBe(false);
		expect(toStudentRow(student('J'), 'F')).toMatchObject({ canJustify: false, canRemoveJustification: true });
	});
});
