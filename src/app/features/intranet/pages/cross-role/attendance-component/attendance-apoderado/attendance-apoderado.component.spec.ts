// * Tests for AttendanceApoderadoComponent — validates child selection and data loading.
// #region Imports
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Subject, of, throwError } from 'rxjs';
import { provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { AttendanceApoderadoComponent } from './attendance-apoderado.component';
import { ErrorHandlerService, StorageService } from '@core/services';
import { HijoApoderado } from '@data/models';
import { AttendanceService } from '@intranet-shared/services';
import { AttendanceDataService } from '@features/intranet/services/attendance/attendance-data.service';

// #endregion

// #region Mocks
const mockHijos: HijoApoderado[] = [
	{
		estudianteId: 1,
		dni: '12345678',
		nombreCompleto: 'Juan Pérez',
		grado: '1ro Primaria',
		seccion: 'A',
		relacion: 'Hijo',
		graOrden: 4,
	},
	{
		estudianteId: 2,
		dni: '87654321',
		nombreCompleto: 'María Pérez',
		grado: '2do Primaria',
		seccion: 'B',
		relacion: 'Hija',
		graOrden: 5,
	},
];

/** Plan 27 · INV-C11: dataset mixto (un hijo fuera de alcance, otro dentro). */
const mockHijosMixtos: HijoApoderado[] = [
	{
		estudianteId: 10,
		dni: '10000001',
		nombreCompleto: 'Pepe Gómez',
		grado: '1ro Primaria',
		seccion: 'A',
		relacion: 'Hijo',
		graOrden: 4, // < 5 → fuera de alcance
	},
	{
		estudianteId: 11,
		dni: '10000002',
		nombreCompleto: 'Lucía Gómez',
		grado: '1ro Secundaria',
		seccion: 'A',
		relacion: 'Hija',
		graOrden: 10, // >= 5 → dentro de alcance
	},
];

const emptyTable = {
	title: 'Test',
	selectedMonth: 1,
	selectedYear: 2026,
	weeks: [],
	counts: { T: 0, A: 0, F: 0, N: 0, '-': 0, X: 0 },
	columnTotals: [],
	grandTotal: '0/0',
};
// #endregion

// #region Tests
describe('AttendanceApoderadoComponent', () => {
	let component: AttendanceApoderadoComponent;
	let asistenciaServiceMock: Partial<AttendanceService>;
	let storageServiceMock: Partial<StorageService>;
	let attendanceDataServiceMock: Partial<AttendanceDataService>;
	const errorHandlerMock = { showError: vi.fn() };

	beforeEach(() => {
		asistenciaServiceMock = {
			getHijos: vi.fn().mockReturnValue(of(mockHijos)),
			getAsistenciaHijo: vi.fn().mockReturnValue(of({ estudianteId: 1, detalle: [], conteoEstados: {} })),
			getEstadosValidos: vi.fn().mockReturnValue(of([])),
		};

		storageServiceMock = {
			getAttendanceMonth: vi.fn().mockReturnValue(null),
			setAttendanceMonth: vi.fn(),
			getSelectedHijoId: vi.fn().mockReturnValue(null),
			setSelectedHijoId: vi.fn(),
			hasUserInfo: vi.fn().mockReturnValue(false),
			getUser: vi.fn().mockReturnValue(null),
			clearAuth: vi.fn(),
			clearPermisos: vi.fn(),
		};

		attendanceDataServiceMock = {
			createEmptyTable: vi.fn().mockReturnValue(emptyTable),
			processAsistencias: vi.fn().mockReturnValue({ ingresos: emptyTable, salidas: emptyTable }),
		};

		TestBed.configureTestingModule({
			providers: [
				provideZonelessChangeDetection(),
				provideHttpClient(),
				provideHttpClientTesting(),
				AttendanceApoderadoComponent,
				{ provide: AttendanceService, useValue: asistenciaServiceMock },
				{ provide: StorageService, useValue: storageServiceMock },
				{ provide: ErrorHandlerService, useValue: errorHandlerMock },
				{ provide: AttendanceDataService, useValue: attendanceDataServiceMock },
			],
		});

		component = TestBed.inject(AttendanceApoderadoComponent);
	});

	it('should be created', () => {
		expect(component).toBeTruthy();
	});

	it('should load hijos on init', () => {
		component.ngOnInit();
		expect(asistenciaServiceMock.getHijos).toHaveBeenCalled();
		expect(component.hijos()).toEqual(mockHijos);
	});

	it('should select first hijo automatically if none stored', () => {
		component.ngOnInit();
		expect(component.selectedHijoId()).toBe(1);
	});

	it('should compute selectedHijo correctly', () => {
		component.ngOnInit();
		expect(component.selectedHijo()?.nombreCompleto).toBe('Juan Pérez');
	});

	it('should call selectHijo and load asistencias', () => {
		component.ngOnInit();
		component.selectHijo(2);

		expect(component.selectedHijoId()).toBe(2);
		expect(storageServiceMock.setSelectedHijoId).toHaveBeenCalledWith(2);
		expect(asistenciaServiceMock.getAsistenciaHijo).toHaveBeenCalled();
	});

	it('should handle empty hijos list', () => {
		asistenciaServiceMock.getHijos = vi.fn().mockReturnValue(of([]));

		component.ngOnInit();

		expect(component.hijos()).toEqual([]);
		expect(component.selectedHijoId()).toBeNull();
	});

	it('should reload data when reload method is called', () => {
		component.ngOnInit();
		expect(asistenciaServiceMock.getAsistenciaHijo).toBeDefined();
		if (asistenciaServiceMock.getAsistenciaHijo) {
			vi.mocked(asistenciaServiceMock.getAsistenciaHijo).mockClear();
		}

		component.reload();

		expect(asistenciaServiceMock.getAsistenciaHijo).toHaveBeenCalled();
	});

	it('#210: la respuesta lenta del hijo anterior no pisa las tablas del hijo seleccionado', () => {
		component.ngOnInit();
		const slow$ = new Subject<unknown>();
		(asistenciaServiceMock.getAsistenciaHijo as ReturnType<typeof vi.fn>).mockReturnValueOnce(slow$ as never);
		(attendanceDataServiceMock.processAsistencias as ReturnType<typeof vi.fn>).mockClear();

		component.selectHijo(2); // petición lenta del hijo 2
		component.selectHijo(1); // el apoderado vuelve al hijo 1 (responde rápido)
		slow$.next({ estudianteId: 2, detalle: [], conteoEstados: {} });

		const nombres = (attendanceDataServiceMock.processAsistencias as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[3]);
		expect(nombres).toEqual(['Juan Pérez']);
	});

	it('#210: un error al cargar avisa al usuario y limpia la tabla vieja', () => {
		component.ngOnInit();
		errorHandlerMock.showError.mockClear();
		(asistenciaServiceMock.getAsistenciaHijo as ReturnType<typeof vi.fn>).mockReturnValueOnce(throwError(() => new Error('fail')));

		component.reload();

		expect(errorHandlerMock.showError).toHaveBeenCalled();
		expect(component.loading()).toBe(false);
		expect(component.ingresos()).toEqual(emptyTable);
	});

	// #region Plan 27 · INV-C11 — Fuera de alcance biométrico

	it('INV-C11: selectedHijoFueraDeAlcance es true cuando el hijo tiene graOrden < 5', () => {
		asistenciaServiceMock.getHijos = vi.fn().mockReturnValue(of(mockHijosMixtos));

		component.ngOnInit();
		// Default: primer hijo (graOrden = 4 → fuera de alcance)
		expect(component.selectedHijoId()).toBe(10);
		expect(component.selectedHijoFueraDeAlcance()).toBe(true);
	});

	it('INV-C11: selectedHijoFueraDeAlcance es false cuando el hijo tiene graOrden >= 5', () => {
		asistenciaServiceMock.getHijos = vi.fn().mockReturnValue(of(mockHijosMixtos));

		component.ngOnInit();
		component.selectHijo(11); // graOrden = 10 → dentro de alcance
		expect(component.selectedHijoFueraDeAlcance()).toBe(false);
	});

	it('INV-C11: alternar entre hijo fuera y dentro recalcula el flag correctamente', () => {
		asistenciaServiceMock.getHijos = vi.fn().mockReturnValue(of(mockHijosMixtos));

		component.ngOnInit();
		// Inicio: primer hijo (fuera)
		expect(component.selectedHijoFueraDeAlcance()).toBe(true);

		component.selectHijo(11);
		expect(component.selectedHijoFueraDeAlcance()).toBe(false);

		component.selectHijo(10);
		expect(component.selectedHijoFueraDeAlcance()).toBe(true);
	});

	it('INV-C11: hijo sin graOrden (sin salón activo) NO dispara fueraDeAlcance', () => {
		// Defensivo: si el BE devuelve null/undefined, no asumimos fuera de alcance.
		const hijosSinSalon: HijoApoderado[] = [
			{
				estudianteId: 20,
				dni: '20000001',
				nombreCompleto: 'Sin Salón',
				grado: '',
				seccion: '',
				relacion: 'Hijo',
				graOrden: null,
			},
		];
		asistenciaServiceMock.getHijos = vi.fn().mockReturnValue(of(hijosSinSalon));

		component.ngOnInit();
		expect(component.selectedHijoFueraDeAlcance()).toBe(false);
	});

	// #endregion
});
// #endregion
