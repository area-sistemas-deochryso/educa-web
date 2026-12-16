// * P127 F7 · cuaderno del profesor: etiqueta de cada día (INV-C15) y cifra del servidor (INV-C19).
// #region Imports
import { describe, expect, it } from 'vitest';

import type { AsistenciaDetalle, EstudianteAsistencia, ResumenAsistenciaDiaria } from '@data/models';

import {
	REGISTER_HOLIDAY,
	REGISTER_PENDING_TODAY,
	buildTeacherRegister,
	registerTotals,
	sortRegisterRows,
} from './teacher-register.mapper';
// #endregion

// #region Helpers
// Noviembre de 2026: el 16 es lunes; «hoy» es el martes 17.
const TODAY = new Date(2026, 10, 17);

const RESUMEN: ResumenAsistenciaDiaria = {
	presentes: 9,
	tardanzas: 1,
	faltas: 2,
	justificados: 1,
	diasExigibles: 13,
	porcentaje: 83,
};

function record(day: number, over: Partial<AsistenciaDetalle> = {}): AsistenciaDetalle {
	return {
		asistenciaId: day,
		fecha: `2026-11-${String(day).padStart(2, '0')}T00:00:00`,
		estadoCodigo: 'A',
		puedeJustificar: false,
		horaEntrada: `2026-11-${String(day).padStart(2, '0')}T07:30:00`,
		horaSalida: null,
		observacion: null,
		...over,
	} as AsistenciaDetalle;
}

function student(id: number, over: Partial<EstudianteAsistencia> = {}): EstudianteAsistencia {
	return {
		estudianteId: id,
		dni: `0000000${id}`,
		nombreCompleto: `Estudiante ${id}`,
		grado: '3ro',
		seccion: 'A',
		asistencias: [],
		feriados: [],
		resumen: RESUMEN,
		...over,
	};
}

function build(students: EstudianteAsistencia[]) {
	return buildTeacherRegister({
		students,
		month: 11,
		year: 2026,
		today: TODAY,
		estadoDiaSinRegistro: (date) => (date < TODAY ? 'F' : 'X'),
	});
}

function cellOf(register: ReturnType<typeof build>, day: number, row = 0) {
	const cell = register.rows[row].cells.find((c) => c.day.dayOfMonth === day);
	if (!cell) throw new Error(`El día ${day} no está en la matriz`);
	return cell;
}
// #endregion

describe('buildTeacherRegister', () => {
	it('las columnas son los días hábiles; el sábado solo aparece si alguien marcó (INV-C14)', () => {
		const sin = build([student(1)]);
		expect(sin.days.some((d) => d.date.getDay() === 6 || d.date.getDay() === 0)).toBe(false);

		const con = build([student(1, { asistencias: [record(14)] })]);
		expect(con.days.map((d) => d.dayOfMonth)).toContain(14);
		expect(con.days.map((d) => d.dayOfMonth)).not.toContain(7);
	});

	it('día hábil pasado sin fila es Falta y se puede justificar', () => {
		const cell = cellOf(build([student(1)]), 16);
		expect(cell.status?.label).toBe('Falta');
		expect(cell.canJustify).toBe(true);
		expect(cell.label).toBe('Estudiante 1, lun 16: Falta');
	});

	it('un feriado es Feriado, no Falta, y no se justifica', () => {
		const cell = cellOf(build([student(1, { feriados: ['2026-11-16T00:00:00'] })]), 16);
		expect(cell.status).toBe(REGISTER_HOLIDAY);
		expect(cell.canJustify).toBe(false);
	});

	it('hoy sin marcación no tiene estado de falta', () => {
		const cell = cellOf(build([student(1)]), 17);
		expect(cell.status).toBe(REGISTER_PENDING_TODAY);
	});

	it('un día por venir no tiene botón', () => {
		expect(cellOf(build([student(1)]), 18).status).toBeNull();
	});

	it('sin la lista de feriados no infiere faltas', () => {
		const cell = cellOf(build([student(1, { feriados: undefined })]), 16);
		expect(cell.status?.label).toBe('Sin registro');
		expect(cell.canJustify).toBe(false);
	});

	it('con fila, justificar lo decide el servidor; una justificada se puede quitar', () => {
		const register = build([
			student(1, {
				asistencias: [
					record(2, { puedeJustificar: true, estadoCodigo: 'T' }),
					record(3),
					record(4, { esJustificado: true, estadoCodigo: 'J', observacion: 'Justificado: [Salud]' }),
				],
			}),
		]);

		expect(cellOf(register, 2).canJustify).toBe(true);
		expect(cellOf(register, 3).canJustify).toBe(false);
		expect(cellOf(register, 4).status?.label).toBe('Justificada');
		expect(cellOf(register, 4).canRemoveJustification).toBe(true);
		expect(cellOf(register, 4).canJustify).toBe(false);
		expect(cellOf(register, 3).entrada).toBe('07:30');
		expect(cellOf(register, 3).salida).toBeNull();
	});

	it('pinta el porcentaje del servidor: null = «Sin registros», sin resumen = «—»', () => {
		const register = build([
			student(1),
			student(2, { resumen: { ...RESUMEN, porcentaje: null } }),
			student(3, { resumen: undefined }),
		]);

		expect(register.rows.map((r) => r.percentLabel)).toEqual(['83 %', 'Sin registros', '—']);
		expect(register.rows[2].countsLabel).toBeNull();
	});
});

describe('sortRegisterRows', () => {
	it('«menor asistencia primero» deja al final a quien no tiene cifra', () => {
		const register = build([
			student(1, { resumen: { ...RESUMEN, porcentaje: null } }),
			student(2, { resumen: { ...RESUMEN, porcentaje: 90 } }),
			student(3, { resumen: { ...RESUMEN, porcentaje: 40 } }),
		]);

		expect(sortRegisterRows(register.rows, 'lowest').map((r) => r.estudianteId)).toEqual([3, 2, 1]);
		expect(sortRegisterRows(register.rows, 'name').map((r) => r.estudianteId)).toEqual([1, 2, 3]);
	});
});

describe('registerTotals', () => {
	it('suma los conteos del servidor', () => {
		expect(registerTotals([student(1), student(2)])).toEqual({ tardanzas: 2, faltas: 4, justificados: 2 });
	});

	it('si falta el resumen de alguien no entrega un total parcial', () => {
		expect(registerTotals([student(1), student(2, { resumen: undefined })])).toBeNull();
	});
});
