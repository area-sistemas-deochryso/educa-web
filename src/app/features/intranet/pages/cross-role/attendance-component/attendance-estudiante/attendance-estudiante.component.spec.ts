// * Tests for AttendanceEstudianteComponent — P127 F4 «mi mes de un vistazo».
// #region Imports
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { of, Subject, throwError } from 'rxjs';
import { provideZonelessChangeDetection } from '@angular/core';

import { AttendanceEstudianteComponent } from './attendance-estudiante.component';
import { AttendanceSignalRService } from '@core/services';
import { AttendanceService } from '@intranet-shared/services';
import type { AsistenciaDetalle, ResumenAsistencia, ResumenAsistenciaDiaria } from '@data/models';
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

const RESUMEN_C1: ResumenAsistenciaDiaria = {
	presentes: 15,
	tardanzas: 2,
	faltas: 1,
	justificados: 2,
	diasExigibles: 20,
	porcentaje: 94,
};

function response(extra: Partial<ResumenAsistencia> = {}): ResumenAsistencia {
	return {
		// * Legacy fields: deliberately different from `resumen` — they must never be the source.
		totalDias: 3,
		diasAsistidos: 1,
		faltas: 0,
		tardanzas: 0,
		porcentajeAsistencia: 33,
		resumen: RESUMEN_C1,
		detalle: [
			row(2, 'A'),
			row(3, 'T', { horaEntrada: '2026-11-03T08:10:00' }),
			row(4, 'J', { esJustificado: true, observacion: 'Cita médica de prueba' }),
		],
		conteoEstados: {
			ingresos: { asistio: 1, tardanza: 1, falta: 0, justificado: 1, pendiente: 0 },
			salidas: { asistio: 1, tardanza: 1, falta: 0, justificado: 1, pendiente: 0 },
		},
		graOrden: 8,
		feriados: ['2026-11-06T00:00:00'],
		...extra,
	};
}
// #endregion

// #region Tests
describe('AttendanceEstudianteComponent', () => {
	let fixture: ComponentFixture<AttendanceEstudianteComponent>;
	let getMisAsistencias: Mock;
	let registrada$: Subject<void>;

	const root = () => fixture.nativeElement as HTMLElement;
	const text = () => root().textContent?.replace(/\s+/g, ' ') ?? '';
	const byId = (id: string) => root().querySelector(`[data-testid="${id}"]`);
	const dayButtons = () => Array.from(root().querySelectorAll<HTMLButtonElement>('button.edu-month-calendar__day'));
	const must = <T>(value: T | null): T => {
		if (value === null) throw new Error('Elemento esperado no encontrado en el DOM');
		return value;
	};
	const dayButton = (day: number) => must(root().querySelector<HTMLButtonElement>(`button[data-day="${day}"]`));

	async function open(res: ResumenAsistencia | null = response()): Promise<void> {
		getMisAsistencias.mockReturnValue(of(res));
		fixture = TestBed.createComponent(AttendanceEstudianteComponent);
		await fixture.whenStable();
	}

	beforeEach(() => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(TODAY);
		getMisAsistencias = vi.fn();
		registrada$ = new Subject<void>();

		TestBed.configureTestingModule({
			providers: [
				provideZonelessChangeDetection(),
				{ provide: AttendanceService, useValue: { getMisAsistencias } },
				{
					provide: AttendanceSignalRService,
					useValue: { connect: vi.fn().mockResolvedValue(undefined), asistenciaRegistrada$: registrada$ },
				},
			],
		});
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it('pide el mes actual al abrir', async () => {
		await open();
		expect(getMisAsistencias).toHaveBeenCalledWith(11, 2026);
	});

	it('c.1: muestra «94 %» y las cuatro cifras del servidor, sin volver a calcular', async () => {
		await open();

		expect(byId('summary-pct')?.textContent?.trim()).toBe('94 %');
		const values = Array.from(root().querySelectorAll('[data-testid="summary-figure"] .figure__value')).map((el) =>
			el.textContent?.trim(),
		);
		expect(values).toEqual(['15', '2', '1', '2']);
		// El campo legado (33 %) no es la fuente.
		expect(text()).not.toContain('33 %');
	});

	it('c.3: porcentaje null muestra «Sin registros», sin «0 %» ni «100 %»', async () => {
		await open(
			response({
				resumen: { presentes: 0, tardanzas: 0, faltas: 0, justificados: 20, diasExigibles: 20, porcentaje: null },
				porcentajeAsistencia: 0,
			}),
		);

		expect(byId('summary-pct')?.textContent?.trim()).toBe('Sin registros');
		expect(text()).not.toMatch(/\b0 %/);
		expect(text()).not.toMatch(/\b100 %/);
	});

	it('sin resumen en la respuesta no muestra «0 %» (el campo legado vale 0) ni «Sin registros»', async () => {
		await open(response({ resumen: undefined, porcentajeAsistencia: 0 }));

		expect(byId('summary-pct')?.textContent?.trim()).toBe('—');
		expect(byId('summary-unavailable')).not.toBeNull();
		expect(text()).not.toMatch(/\b0 %/);
		expect(dayButtons().length).toBeGreaterThan(0); // el calendario sigue funcionando
	});

	it('c.5: graOrden 4 muestra el aviso en segunda persona y ningún porcentaje ni calendario', async () => {
		await open(
			response({
				graOrden: 4,
				detalle: [],
				resumen: { presentes: 0, tardanzas: 0, faltas: 0, justificados: 0, diasExigibles: 0, porcentaje: null },
			}),
		);

		expect(text()).toContain('Aún no usas la asistencia biométrica');
		expect(byId('summary-pct')).toBeNull();
		expect(dayButtons()).toHaveLength(0);
	});

	it('cada día del mes tiene una etiqueta escrita', async () => {
		await open();

		const labels = dayButtons().map((b) => b.getAttribute('aria-label') ?? '');
		expect(labels.length).toBeGreaterThan(5);
		for (const label of labels) {
			expect(label).toMatch(/: (Asististe|Tarde|Faltaste|Justificado|Feriado|Sin entrada aún|Sin registro|Por venir)$/);
		}
		expect(labels).toContain('lunes 2 de noviembre: Asististe');
		expect(labels).toContain('martes 3 de noviembre: Tarde');
		expect(labels).toContain('miércoles 4 de noviembre: Justificado');
		expect(labels).toContain('jueves 5 de noviembre: Faltaste');
		expect(labels).toContain('viernes 6 de noviembre: Feriado');
		expect(labels).toContain('martes 17 de noviembre: Sin entrada aún');
	});

	it('elegir un día muestra su entrada y su salida', async () => {
		await open();

		dayButton(2).click();
		await fixture.whenStable();

		expect(byId('day-detail')?.textContent).toContain('lunes 2 de noviembre');
		expect(byId('detail-entrada')?.textContent).toMatch(/07:30/);
		expect(byId('detail-salida')?.textContent).toMatch(/14:00/);
	});

	it('elegir un día justificado muestra la observación', async () => {
		await open();

		dayButton(4).click();
		await fixture.whenStable();

		expect(byId('detail-observacion')?.textContent).toContain('Cita médica de prueba');
	});

	it('abre el detalle en el día más reciente', async () => {
		await open();
		expect(byId('day-detail')?.textContent).toContain('martes 17 de noviembre');
	});

	it('no se puede avanzar más allá del mes actual', async () => {
		await open();
		const next = must(root().querySelector<HTMLButtonElement>('button[aria-label="Mes siguiente"]'));
		expect(next.disabled).toBe(true);
	});

	it('mes anterior pide ese mes al servidor', async () => {
		await open();

		must(root().querySelector<HTMLButtonElement>('button[aria-label="Mes anterior"]')).click();
		await fixture.whenStable();

		expect(getMisAsistencias).toHaveBeenLastCalledWith(10, 2026);
	});

	it('un error de carga muestra el bloque de error y reintenta', async () => {
		getMisAsistencias.mockReturnValue(throwError(() => new Error('sin red')));
		fixture = TestBed.createComponent(AttendanceEstudianteComponent);
		await fixture.whenStable();

		expect(root().querySelector('[role="alert"]')?.textContent).toContain('No pudimos cargar tu asistencia');

		getMisAsistencias.mockReturnValue(of(response()));
		must(root().querySelector<HTMLButtonElement>('[role="alert"] button')).click();
		await fixture.whenStable();

		expect(byId('summary-pct')?.textContent?.trim()).toBe('94 %');
	});

	it('una asistencia registrada por SignalR recarga el mes actual', async () => {
		await open();
		getMisAsistencias.mockClear();

		registrada$.next();
		await fixture.whenStable();

		expect(getMisAsistencias).toHaveBeenCalledTimes(1);
	});
});
// #endregion
