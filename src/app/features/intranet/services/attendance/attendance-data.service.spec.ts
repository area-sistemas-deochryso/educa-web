// * Tests for AttendanceDataService — día sin registro = F (salvo feriado/fin de semana/hoy/futuro) y columna Sábado.
// #region Imports
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { AsistenciaDetalle, ConteoEstadosMensual } from '@data/models';
import type {
	AttendanceTable,
	CombinedAttendanceDay,
	CombinedAttendanceTable,
} from '@features/intranet/pages/cross-role/attendance-component/models/attendance.types';

import { CalendarUtilsService } from '../calendar/calendar-utils.service';
import { AttendanceDataService } from './attendance-data.service';

// #endregion

// #region Helpers
// Hoy simulado: miércoles 21-oct-2026. Octubre 2026: 1 = jueves, 24 = sábado.
const HOY = new Date(2026, 9, 21, 10, 0, 0);

function registro(dia: number, estado: 'A' | 'T' | 'F' = 'A'): AsistenciaDetalle {
	const fecha = `2026-10-${String(dia).padStart(2, '0')}T00:00:00`;
	return {
		asistenciaId: dia,
		fecha,
		sede: 'Sede',
		horaEntrada: `2026-10-${String(dia).padStart(2, '0')}T07:25:00`,
		horaSalida: `2026-10-${String(dia).padStart(2, '0')}T14:40:00`,
		estado: 'Completa',
		observacion: null,
		tipoPersona: 'E',
		estadoCodigo: estado,
		estadoDescripcion: '',
		puedeJustificar: false,
		esJustificado: false,
		estadoIngreso: estado,
		estadoSalida: 'A',
	};
}

function statusDe(tabla: AttendanceTable, dia: number): string | undefined {
	for (const semana of tabla.weeks) {
		const celda = semana.days.find((d) => d.date?.getDate() === dia);
		if (celda) return celda.status;
	}
	return undefined;
}
// #endregion

// #region Tests
describe('AttendanceDataService', () => {
	let service: AttendanceDataService;

	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(HOY);
		TestBed.configureTestingModule({ providers: [AttendanceDataService, CalendarUtilsService] });
		service = TestBed.inject(AttendanceDataService);
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	describe('día sin registro', () => {
		it('día hábil pasado sin registro es F', () => {
			const { ingresos, salidas } = service.processAsistencias([registro(1)], 10, 2026, 'Ana', undefined, []);

			expect(statusDe(ingresos, 2)).toBe('F'); // viernes pasado
			expect(statusDe(salidas, 2)).toBe('F');
			expect(statusDe(ingresos, 1)).toBe('A'); // con registro: se respeta el estado del backend
		});

		it('feriado sin registro NO es F', () => {
			const { ingresos } = service.processAsistencias([registro(1)], 10, 2026, 'Ana', undefined, [
				'2026-10-08T00:00:00',
			]);

			expect(statusDe(ingresos, 8)).toBe('X');
			expect(statusDe(ingresos, 7)).toBe('F');
		});

		it('hoy y días futuros sin registro NO son F', () => {
			const { ingresos } = service.processAsistencias([registro(1)], 10, 2026, 'Ana', undefined, []);

			expect(statusDe(ingresos, 21)).toBe('X'); // hoy
			expect(statusDe(ingresos, 22)).toBe('X'); // futuro
			expect(statusDe(ingresos, 30)).toBe('X');
		});

		it('sin lista de feriados (undefined) no se infiere F', () => {
			const { ingresos } = service.processAsistencias([registro(1)], 10, 2026, 'Ana');

			expect(statusDe(ingresos, 2)).toBe('X');
		});

		it('antes del inicio de registro (26-ene-2026) no es F', () => {
			const { ingresos } = service.processAsistencias([], 1, 2026, 'Ana', undefined, []);

			expect(statusDe(ingresos, 12)).toBe('X'); // 12-ene-2026, lunes anterior al corte
			expect(statusDe(ingresos, 27)).toBe('F'); // martes posterior al corte
		});

		it('con conteo del backend, las faltas sin registro se suman a F y no se pierden', () => {
			const conteo: ConteoEstadosMensual = {
				ingresos: { asistio: 1, tardanza: 0, falta: 1, justificado: 0, pendiente: 0 },
				salidas: { asistio: 1, tardanza: 0, falta: 0, justificado: 0, pendiente: 0 },
			};

			const { ingresos, salidas } = service.processAsistencias(
				[registro(1)],
				10,
				2026,
				'Ana',
				conteo,
				[],
			);

			// Días hábiles pasados sin registro en oct-2026 (2, 5-9, 12-16, 19-20) = 13
			expect(ingresos.counts.F).toBe(1 + 13);
			expect(salidas.counts.F).toBe(0 + 13);
		});
	});

	describe('columna Sábado (INV-C14)', () => {
		it('sin registro en sábado: 5 columnas', () => {
			const { ingresos } = service.processAsistencias([registro(1)], 10, 2026, 'Ana', undefined, []);

			expect(ingresos.dayHeaders).toHaveLength(5);
			expect(ingresos.weeks.every((w) => w.days.length === 5)).toBe(true);
		});

		it('con registro en sábado: 6 columnas y el sábado sin registro NO es F', () => {
			const { ingresos } = service.processAsistencias(
				[registro(1), registro(17, 'T')],
				10,
				2026,
				'Prof',
				undefined,
				[],
			);

			expect(ingresos.dayHeaders).toEqual([
				'Lunes',
				'Martes',
				'Miércoles',
				'Jueves',
				'Viernes',
				'Sábado',
			]);
			expect(ingresos.weeks.every((w) => w.days.length === 6)).toBe(true);
			expect(ingresos.columnTotals).toHaveLength(6);
			expect(statusDe(ingresos, 17)).toBe('T'); // sábado con registro
			expect(statusDe(ingresos, 10)).toBe('X'); // sábado pasado sin registro: día posible, no falta
			expect(statusDe(ingresos, 24)).toBe('X'); // sábado futuro
		});
	});

	describe('combineTables (vista unificada)', () => {
		function combinar(registros: AsistenciaDetalle[], month = 10, feriados: string[] = [], conteo?: ConteoEstadosMensual) {
			const { ingresos, salidas } = service.processAsistencias(registros, month, 2026, 'Ana', conteo, feriados);
			const combined = service.combineTables(ingresos, salidas, 'Mis Asistencias');
			if (!combined) throw new Error('combineTables devolvió null para tablas del mismo mes');
			return { ingresos, salidas, combined };
		}

		function celdaDe(tabla: CombinedAttendanceTable, dia: number): CombinedAttendanceDay {
			for (const semana of tabla.weeks) {
				const celda = semana.days.find((d) => d.date?.getDate() === dia);
				if (celda) return celda;
			}
			throw new Error(`No hay celda para el día ${dia}`);
		}

		it('día con ingreso T y salida A: la celda trae ambos estados y horas', () => {
			const conTardanza: AsistenciaDetalle = {
				...registro(1, 'T'),
				horaEntrada: '2026-10-01T07:53:00',
				horaSalida: '2026-10-01T15:09:00',
			};
			const { combined, ingresos, salidas } = combinar([conTardanza]);
			const celda = celdaDe(combined, 1);

			expect(celda.ingreso.status).toBe('T');
			expect(celda.salida.status).toBe('A');
			expect(celda.ingreso.hora).toBe(ingresos.weeks[0].days.find((d) => d.date?.getDate() === 1)?.hora);
			expect(celda.salida.hora).toBe(salidas.weeks[0].days.find((d) => d.date?.getDate() === 1)?.hora);
			expect(celda.ingreso.hora).toContain('07:53');
			expect(celda.salida.hora).toMatch(/0?3:09|15:09/);
		});

		it('día hábil pasado sin registro: F en ambas mitades', () => {
			const celda = celdaDe(combinar([registro(1)]).combined, 2);

			expect(celda.ingreso).toEqual({ status: 'F', hora: null });
			expect(celda.salida).toEqual({ status: 'F', hora: null });
		});

		it('feriado, futuro y antes del 26-ene-2026: X en ambas mitades', () => {
			const octubre = combinar([registro(1)], 10, ['2026-10-08T00:00:00']).combined;
			const enero = combinar([], 1).combined;

			for (const celda of [celdaDe(octubre, 8), celdaDe(octubre, 22), celdaDe(enero, 12)]) {
				expect(celda?.ingreso.status).toBe('X');
				expect(celda?.salida.status).toBe('X');
			}
		});

		it('hoy con ingreso y sin salida: salida pendiente (-) sin hora', () => {
			const hoy: AsistenciaDetalle = { ...registro(21), horaSalida: null, estadoSalida: '-' };
			const celda = celdaDe(combinar([hoy]).combined, 21);

			expect(celda.ingreso.status).toBe('A');
			expect(celda.salida).toEqual({ status: '-', hora: null });
		});

		it('relleno de semana (date: null) se conserva vacío', () => {
			// Octubre 2026 arranca jueves: lun-mié de la semana 1 son relleno.
			const primeraSemana = combinar([registro(1)]).combined.weeks[0];

			expect(primeraSemana.days.slice(0, 3).every((d) => d.date === null)).toBe(true);
			expect(primeraSemana.days[3].date?.getDate()).toBe(1);
		});

		it('INV-C14: con registro en sábado, 6 columnas también en la vista unificada', () => {
			const { combined } = combinar([registro(1), registro(17, 'T')]);

			expect(combined.dayHeaders).toHaveLength(6);
			expect(combined.weeks.every((w) => w.days.length === 6)).toBe(true);
			expect(celdaDe(combined, 17)?.ingreso.status).toBe('T');
		});

		it('los contadores son los counts de cada tabla de origen (no se recalculan)', () => {
			const conteo: ConteoEstadosMensual = {
				ingresos: { asistio: 1, tardanza: 2, falta: 1, justificado: 1, pendiente: 0 },
				salidas: { asistio: 3, tardanza: 0, falta: 0, justificado: 0, pendiente: 1 },
			};
			const { combined, ingresos, salidas } = combinar([registro(1)], 10, [], conteo);

			expect(combined.ingresosCounts).toEqual(ingresos.counts);
			expect(combined.salidasCounts).toEqual(salidas.counts);
			expect(combined.selectedMonth).toBe(10);
			expect(combined.selectedYear).toBe(2026);
			expect(combined.title).toBe('Mis Asistencias');
		});

		it('tablas de meses distintos: devuelve null (no combina por índice)', () => {
			const { ingresos } = service.processAsistencias([registro(1)], 10, 2026, 'Ana', undefined, []);
			const { salidas } = service.processAsistencias([], 9, 2026, 'Ana', undefined, []);

			expect(service.combineTables(ingresos, salidas, 'x')).toBeNull();
		});
	});
});
// #endregion
