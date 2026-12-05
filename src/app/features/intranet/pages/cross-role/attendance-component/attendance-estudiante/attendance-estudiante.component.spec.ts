// * Tests for AttendanceEstudianteComponent — validates data loading and state management.
// #region Imports
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { of, Subject } from 'rxjs';
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { AttendanceEstudianteComponent } from './attendance-estudiante.component';
import { AttendanceSignalRService } from '@core/services';
import { AttendanceService } from '@intranet-shared/services';
import { AttendanceDataService } from '@features/intranet/services/attendance/attendance-data.service';
import { AuthStore } from '@core/store';
import { ViewAsContext, ViewAsContextService } from '@core/services/view-as';

// #endregion

// #region Mocks
const emptyTable = {
	title: 'Test',
	selectedMonth: 1,
	selectedYear: 2026,
	weeks: [],
	counts: { T: 0, A: 0, F: 0, N: 0, '-': 0, X: 0 },
	columnTotals: [],
	grandTotal: '0/0',
};

const combinedTable = {
	title: 'Mis Asistencias',
	selectedMonth: 1,
	selectedYear: 2026,
	weeks: [],
	ingresosCounts: { T: 0, A: 0, F: 0, J: 0, '-': 0, X: 0 },
	salidasCounts: { T: 0, A: 0, F: 0, J: 0, '-': 0, X: 0 },
};

const mockResumen = {
	estudianteId: 1,
	feriados: ['2026-01-01'],
	detalle: [
		{
			fecha: new Date(2026, 0, 27),
			horaEntrada: new Date(2026, 0, 27, 8, 0),
			horaSalida: new Date(2026, 0, 27, 14, 0),
		},
	],
	conteoEstados: {},
};
// #endregion

// #region Tests
describe('AttendanceEstudianteComponent', () => {
	let component: AttendanceEstudianteComponent;
	let asistenciaServiceMock: Partial<AttendanceService>;
	let attendanceDataServiceMock: Partial<AttendanceDataService>;
	const viewAsActiveContext = signal<ViewAsContext | null>(null);

	beforeEach(() => {
		viewAsActiveContext.set(null);
		asistenciaServiceMock = {
			getMisAsistencias: vi.fn().mockReturnValue(of(mockResumen)),
			getEstadosValidos: vi.fn().mockReturnValue(of([])),
		};

		attendanceDataServiceMock = {
			createEmptyTable: vi.fn().mockReturnValue(emptyTable),
			processAsistencias: vi
				.fn()
				.mockReturnValue({ ingresos: emptyTable, salidas: emptyTable }),
			combineTables: vi.fn().mockReturnValue(combinedTable),
		};

		TestBed.configureTestingModule({
			providers: [
				provideZonelessChangeDetection(),
				provideHttpClient(),
				provideHttpClientTesting(),
				AttendanceEstudianteComponent,
				{ provide: AttendanceService, useValue: asistenciaServiceMock },
				{ provide: AttendanceDataService, useValue: attendanceDataServiceMock },
				{ provide: AuthStore, useValue: { user: () => ({ nombreCompleto: 'Test User' }) } },
				{ provide: ViewAsContextService, useValue: { activeContext: viewAsActiveContext } },
				{
					provide: AttendanceSignalRService,
					useValue: {
						connect: vi.fn().mockResolvedValue(undefined),
						asistenciaRegistrada$: new Subject(),
					},
				},
			],
		});

		component = TestBed.inject(AttendanceEstudianteComponent);
	});

	it('should be created', () => {
		expect(component).toBeTruthy();
	});

	it('should initialize loading as false', () => {
		expect(component.loading()).toBe(false);
	});

	it('should load asistencias on init', () => {
		component.ngOnInit();
		expect(asistenciaServiceMock.getMisAsistencias).toHaveBeenCalled();
	});

	it('should set hasData to true when detalle is non-empty', () => {
		component.ngOnInit();
		expect(component.hasData()).toBe(true);
	});

	it('should set hasData to false when detalle is empty', () => {
		asistenciaServiceMock.getMisAsistencias = vi
			.fn()
			.mockReturnValue(of({ estudianteId: 1, detalle: [] }));

		component.ngOnInit();
		expect(component.hasData()).toBe(false);
	});

	it('should set hasData to false when response is null', () => {
		asistenciaServiceMock.getMisAsistencias = vi.fn().mockReturnValue(of(null));

		component.ngOnInit();
		expect(component.hasData()).toBe(false);
	});

	it('should call processAsistencias with current month and year', () => {
		const now = new Date();
		const currentMonth = now.getMonth() + 1;
		const currentYear = now.getFullYear();

		component.ngOnInit();

		expect(attendanceDataServiceMock.processAsistencias).toHaveBeenCalledWith(
			mockResumen.detalle,
			currentMonth,
			currentYear,
			'Test User',
			mockResumen.conteoEstados,
			mockResumen.feriados,
		);
	});

	it('INV-VIEWAS01: under "ver como" the table titles use the impersonated student name', () => {
		viewAsActiveContext.set({
			entityId: 21,
			rol: 'Estudiante',
			nombreCompleto: 'PURIS ENCISO AKEMY',
		});

		component.ngOnInit();

		expect(attendanceDataServiceMock.processAsistencias).toHaveBeenCalledWith(
			mockResumen.detalle,
			expect.any(Number),
			expect.any(Number),
			'PURIS ENCISO AKEMY',
			mockResumen.conteoEstados,
			mockResumen.feriados,
		);
	});

	it('should reload on reload()', () => {
		component.reload();
		expect(asistenciaServiceMock.getMisAsistencias).toHaveBeenCalled();
	});

	it('should call getMisAsistencias with new month on onIngresosMonthChange', () => {
		component.ngOnInit();
		expect(asistenciaServiceMock.getMisAsistencias).toBeDefined();
		if (asistenciaServiceMock.getMisAsistencias) {
			vi.mocked(asistenciaServiceMock.getMisAsistencias).mockClear();
		}

		component.onIngresosMonthChange(5);

		expect(asistenciaServiceMock.getMisAsistencias).toHaveBeenCalledWith(5, expect.any(Number));
	});

	it('should call getMisAsistencias with new month on onSalidasMonthChange', () => {
		component.ngOnInit();
		expect(asistenciaServiceMock.getMisAsistencias).toBeDefined();
		if (asistenciaServiceMock.getMisAsistencias) {
			vi.mocked(asistenciaServiceMock.getMisAsistencias).mockClear();
		}

		component.onSalidasMonthChange(8);

		expect(asistenciaServiceMock.getMisAsistencias).toHaveBeenCalledWith(8, expect.any(Number));
	});

	// #region Plan 27 · INV-C11 — Fuera de alcance biométrico

	it('INV-C11: fueraDeAlcance es true cuando el BE devuelve graOrden < 5', () => {
		asistenciaServiceMock.getMisAsistencias = vi
			.fn()
			.mockReturnValue(of({ detalle: [], conteoEstados: {}, graOrden: 4 }));

		component.ngOnInit();
		expect(component.graOrden()).toBe(4);
		expect(component.fueraDeAlcance()).toBe(true);
	});

	it('INV-C11: fueraDeAlcance es false cuando el BE devuelve graOrden >= 5', () => {
		asistenciaServiceMock.getMisAsistencias = vi
			.fn()
			.mockReturnValue(of({ detalle: [], conteoEstados: {}, graOrden: 10 }));

		component.ngOnInit();
		expect(component.fueraDeAlcance()).toBe(false);
	});

	it('INV-C11: fueraDeAlcance es false cuando el BE omite graOrden (null/undefined)', () => {
		// Defensivo: sin graOrden conocido, NO mostrar el aviso.
		asistenciaServiceMock.getMisAsistencias = vi
			.fn()
			.mockReturnValue(of({ detalle: [], conteoEstados: {} }));

		component.ngOnInit();
		expect(component.fueraDeAlcance()).toBe(false);
	});

	// #endregion

	// #region Vista unificada

	it('abre en vista unificada', () => {
		expect(component.viewMode()).toBe('unified');
	});

	it('el selector cambia a vista separada y vuelve a unificada', () => {
		component.setViewMode('split');
		expect(component.viewMode()).toBe('split');

		component.setViewMode('unified');
		expect(component.viewMode()).toBe('unified');
	});

	it('onMonthChange hace un solo fetch y actualiza ingresos y salidas', () => {
		const ingresosMayo = { ...emptyTable, title: 'Ingresos', selectedMonth: 5 };
		const salidasMayo = { ...emptyTable, title: 'Salidas', selectedMonth: 5 };
		component.ngOnInit();
		(asistenciaServiceMock.getMisAsistencias as Mock).mockClear();
		(attendanceDataServiceMock.processAsistencias as Mock).mockReturnValue({
			ingresos: ingresosMayo,
			salidas: salidasMayo,
		});

		component.onMonthChange(5);

		expect(asistenciaServiceMock.getMisAsistencias).toHaveBeenCalledTimes(1);
		expect(asistenciaServiceMock.getMisAsistencias).toHaveBeenCalledWith(5, expect.any(Number));
		expect(component.ingresos().selectedMonth).toBe(5);
		expect(component.salidas().selectedMonth).toBe(5);
	});

	it('combined arma la tabla unificada desde ingresos() y salidas()', () => {
		expect(component.combined()).toEqual(combinedTable);
		expect(attendanceDataServiceMock.combineTables).toHaveBeenCalledWith(
			component.ingresos(),
			component.salidas(),
			'Mis Asistencias',
		);
	});

	it('al volver a unificada con meses desalineados (combined null) recarga el mes de ingresos', () => {
		(attendanceDataServiceMock.combineTables as Mock).mockReturnValue(null);
		component.setViewMode('split');
		(asistenciaServiceMock.getMisAsistencias as Mock).mockClear();

		component.setViewMode('unified');

		expect(asistenciaServiceMock.getMisAsistencias).toHaveBeenCalledTimes(1);
		expect(asistenciaServiceMock.getMisAsistencias).toHaveBeenCalledWith(
			component.ingresos().selectedMonth,
			expect.any(Number),
		);
	});

	// #endregion

	// #region Template — INV-C11 con vista unificada

	it('INV-C11: fuera de alcance muestra el aviso, sin selector de vista ni calendarios', () => {
		asistenciaServiceMock.getMisAsistencias = vi
			.fn()
			.mockReturnValue(of({ ...mockResumen, graOrden: 4 }));

		const fixture = TestBed.createComponent(AttendanceEstudianteComponent);
		fixture.detectChanges();
		const host = fixture.nativeElement as HTMLElement;

		expect(host.querySelector('app-attendance-scope-student-notice')).not.toBeNull();
		expect(host.querySelector('[data-testid="view-mode-selector"]')).toBeNull();
		expect(host.querySelector('app-attendance-combined-heatmap')).toBeNull();
		expect(host.querySelector('app-attendance-heatmap')).toBeNull();
	});

	it('dentro de alcance con datos: selector visible y calendario unificado por defecto', () => {
		const fixture = TestBed.createComponent(AttendanceEstudianteComponent);
		fixture.detectChanges();
		const host = fixture.nativeElement as HTMLElement;

		expect(host.querySelector('[data-testid="view-mode-selector"]')).not.toBeNull();
		expect(host.querySelector('app-attendance-combined-heatmap')).not.toBeNull();
		expect(host.querySelector('app-attendance-heatmap')).toBeNull();
	});

	// #endregion
});
// #endregion
