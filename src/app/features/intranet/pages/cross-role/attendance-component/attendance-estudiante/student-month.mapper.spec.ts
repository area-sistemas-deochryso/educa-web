// * Tests for buildStudentMonth — each day gets a written label; the figure never comes from here.
// #region Imports
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { provideZonelessChangeDetection } from '@angular/core';

import type { AsistenciaDetalle } from '@data/models';
import { AttendanceDataService } from '@features/intranet/services/attendance/attendance-data.service';
import { buildStudentMonth, studentDayKey } from './student-month.mapper';
// #endregion

// #region Fixtures
// * Synthetic data only. "Today" is Tuesday 17/11/2026 10:00.
const TODAY = new Date(2026, 10, 17, 10, 0);

function row(day: number, code: AsistenciaDetalle['estadoCodigo'], extra: Partial<AsistenciaDetalle> = {}): AsistenciaDetalle {
	const date = `2026-11-${String(day).padStart(2, '0')}`;
	return {
		asistenciaId: day,
		fecha: `${date}T00:00:00`,
		sede: 'Sede de prueba',
		horaEntrada: code === 'F' ? null : `${date}T07:30:00`,
		horaSalida: code === 'F' ? null : `${date}T14:00:00`,
		estado: 'Completa',
		observacion: null,
		tipoPersona: 'E',
		estadoCodigo: code,
		estadoDescripcion: '',
		puedeJustificar: false,
		esJustificado: false,
		estadoIngreso: code,
		estadoSalida: code,
		...extra,
	};
}
// #endregion

describe('buildStudentMonth', () => {
	let data: AttendanceDataService;

	beforeEach(() => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(TODAY);
		TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
		data = TestBed.inject(AttendanceDataService);
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	function build(detalle: AsistenciaDetalle[], feriados: string[] | undefined, month = 11, year = 2026) {
		return buildStudentMonth({
			detalle,
			feriados,
			month,
			year,
			today: TODAY,
			estadoDiaSinRegistro: (date, keys) => data.estadoDiaSinRegistro(date, keys),
		});
	}

	function labelOf(result: ReturnType<typeof build>, day: number): string | undefined {
		return result.days.find((d) => d.date.getDate() === day)?.label;
	}

	it('escribe una etiqueta por cada estado de un día con marcación', () => {
		const result = build(
			[row(2, 'A'), row(3, 'T'), row(4, 'J', { esJustificado: true }), row(5, 'F')],
			['2026-11-06T00:00:00'],
		);

		expect(labelOf(result, 2)).toBe('lunes 2 de noviembre: Asististe');
		expect(labelOf(result, 3)).toBe('martes 3 de noviembre: Tarde');
		expect(labelOf(result, 4)).toBe('miércoles 4 de noviembre: Justificado');
		expect(labelOf(result, 5)).toBe('jueves 5 de noviembre: Faltaste');
	});

	it('etiqueta los días sin fila: falta, feriado y hoy', () => {
		const result = build([row(2, 'A')], ['2026-11-06T00:00:00']);

		expect(labelOf(result, 3)).toBe('martes 3 de noviembre: Faltaste');
		expect(labelOf(result, 6)).toBe('viernes 6 de noviembre: Feriado');
		expect(labelOf(result, 17)).toBe('martes 17 de noviembre: Sin entrada aún');
	});

	it('cada celda muestra una palabra visible: el estado y, si hay marcación, la hora', () => {
		const result = build([row(2, 'A'), row(5, 'F')], ['2026-11-06T00:00:00']);
		const secondary = (day: number) => result.days.find((d) => d.date.getDate() === day)?.secondary;

		expect(secondary(2)).toMatch(/07:30/);
		expect(secondary(5)).toBe('Faltaste\n—');
		expect(secondary(6)).toBe('Feriado');
		expect(secondary(17)).toBe('Hoy\nSin entrada aún');
	});

	it('hoy sin fila nunca es falta aunque el día ya esté avanzado', () => {
		const result = build([], ['2026-11-06T00:00:00']);
		expect(labelOf(result, 17)).not.toContain('Faltaste');
	});

	it('sin lista de feriados no infiere falta: dice Sin registro', () => {
		const result = build([row(2, 'A')], undefined);
		expect(labelOf(result, 3)).toBe('martes 3 de noviembre: Sin registro');
	});

	it('antes del inicio del registro dice Sin registro', () => {
		// 26/01/2026 es el inicio: el lunes 19/01 no puede ser falta.
		const result = build([], [], 1, 2026);
		expect(labelOf(result, 19)).toBe('lunes 19 de enero: Sin registro');
		expect(labelOf(result, 27)).toBe('martes 27 de enero: Faltaste');
	});

	it('los días hábiles futuros se muestran como «Por venir» y los fines de semana sin marcación no se dibujan', () => {
		const result = build([row(2, 'A')], []);

		expect(labelOf(result, 18)).toBe('miércoles 18 de noviembre: Por venir'); // futuro
		expect(result.days.some((d) => d.date.getDay() === 6 || d.date.getDay() === 0)).toBe(false);
		expect(result.hasWeekendRecord).toBe(false);
	});

	it('un sábado con marcación sí aparece y activa la columna del sábado (INV-C14)', () => {
		const result = build([row(7, 'A')], []); // sábado 7/11
		expect(labelOf(result, 7)).toBe('sábado 7 de noviembre: Asististe');
		expect(result.hasWeekendRecord).toBe(true);
	});

	it('el detalle trae entrada, salida y observación de la marcación', () => {
		const result = build(
			[row(4, 'J', { esJustificado: true, observacion: 'Cita médica de prueba' })],
			[],
		);
		const detail = result.details.get(studentDayKey(new Date(2026, 10, 4)));

		expect(detail?.status.label).toBe('Justificado');
		expect(detail?.entrada).toMatch(/07:30/);
		expect(detail?.salida).toMatch(/14:00/);
		expect(detail?.observacion).toBe('Cita médica de prueba');
	});

	it('el detalle de una falta dice que no hay entrada ni salida registradas', () => {
		const result = build([], []);
		const detail = result.details.get(studentDayKey(new Date(2026, 10, 3)));

		expect(detail?.status.label).toBe('Faltaste');
		expect(detail?.entrada).toBe('No registrada');
		expect(detail?.salida).toBe('No registrada');
	});

	it('el detalle de hoy dice «Aún sin registrar», no «No registrada»', () => {
		const result = build([], []);
		const detail = result.details.get(studentDayKey(TODAY));

		expect(detail?.entrada).toBe('Aún sin registrar');
		expect(detail?.salida).toBe('Aún sin registrar');
	});
});
