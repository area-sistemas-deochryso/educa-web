import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ErrorHandlerService } from '@core/services/error';

import { EmailOutboxDashboardDiaService } from '@features/intranet/pages/admin/email-outbox-shared';

import { DiagnosticoCorreosDiaDto } from '../models/correos-dia.models';

import { CorreosDiaFacade } from './correos-dia.facade';
import { CorreosDiaService } from './correos-dia.service';
import { CorreosDiaStore } from './correos-dia.store';

function makeDto(overrides: Partial<DiagnosticoCorreosDiaDto> = {}): DiagnosticoCorreosDiaDto {
	return {
		fecha: '2026-04-27',
		sedeId: null,
		resumen: {
			entradasMarcadas: 10,
			estudiantesConEntrada: 10,
			estudiantesFueraDeAlcance: 0,
			estudiantesSinCorreoApoderado: 0,
			correosApoderadosBlacklisteados: 0,
			correosEnviados: 10,
			correosFallidos: 0,
			correosPendientes: 0,
			correosFaltantes: 0,
		},
		estudiantesSinCorreo: [],
		apoderadosBlacklisteados: [],
		entradasSinCorreoEnviado: [],
		entradasConCorreoEnviado: [],
		generatedAt: '2026-04-27T07:30:00',
		...overrides,
	};
}

function createMockApi() {
	return {
		obtenerDiagnostico: vi.fn().mockReturnValue(of(makeDto())),
		reencolar: vi.fn(),
	};
}

function createMockEmailOutboxApi() {
	return {
		obtenerAsistenciasSinCorreo: vi.fn().mockReturnValue(of([])),
	};
}

function createMockErrorHandler() {
	return {
		showError: vi.fn(),
		showSuccess: vi.fn(),
		showWarning: vi.fn(),
		handle: vi.fn(),
	};
}

describe('CorreosDiaFacade', () => {
	let facade: CorreosDiaFacade;
	let store: CorreosDiaStore;
	let api: ReturnType<typeof createMockApi>;
	let emailOutboxApi: ReturnType<typeof createMockEmailOutboxApi>;
	let errorHandler: ReturnType<typeof createMockErrorHandler>;

	beforeEach(() => {
		api = createMockApi();
		emailOutboxApi = createMockEmailOutboxApi();
		errorHandler = createMockErrorHandler();
		TestBed.configureTestingModule({
			providers: [
				CorreosDiaFacade,
				CorreosDiaStore,
				{ provide: CorreosDiaService, useValue: api },
				{ provide: EmailOutboxDashboardDiaService, useValue: emailOutboxApi },
				{ provide: ErrorHandlerService, useValue: errorHandler },
			],
		});
		facade = TestBed.inject(CorreosDiaFacade);
		store = TestBed.inject(CorreosDiaStore);
	});

	it('loadData happy path: setLoading(true) → setDto(dto) → setLoading(false)', () => {
		const dto = makeDto({ resumen: { ...makeDto().resumen, correosEnviados: 42 } });
		api.obtenerDiagnostico.mockReturnValueOnce(of(dto));

		facade.loadData();

		expect(api.obtenerDiagnostico).toHaveBeenCalledWith(undefined, null);
		expect(store.dto()).toBe(dto);
		expect(store.loading()).toBe(false);
		expect(store.error()).toBeNull();
	});

	it('loadData: tambien carga attendanceGaps via EmailOutboxDashboardDiaService', () => {
		const gaps = [
			{
				alumno: 'Juan Pérez',
				grado: '3ro',
				tipo: 'ENTRADA',
				horaRegistro: '08:05',
				outboxId: null,
				outboxEstado: null,
			},
		];
		emailOutboxApi.obtenerAsistenciasSinCorreo.mockReturnValueOnce(of(gaps));

		facade.loadData();

		expect(emailOutboxApi.obtenerAsistenciasSinCorreo).toHaveBeenCalledWith(undefined);
		expect(store.attendanceGaps()).toEqual(gaps);
	});

	it('loadData: attendanceGaps degrada a lista vacia si el endpoint falla', () => {
		emailOutboxApi.obtenerAsistenciasSinCorreo.mockReturnValueOnce(
			throwError(() => new HttpErrorResponse({ status: 500 })),
		);

		facade.loadData();

		expect(store.attendanceGaps()).toEqual([]);
		expect(store.dto()).not.toBeNull();
		expect(store.loading()).toBe(false);
	});

	it('loadData propaga fecha y sedeId del store al service', () => {
		store.setFechaConsulta('2026-04-20');
		store.setSedeId(7);

		facade.loadData();

		expect(api.obtenerDiagnostico).toHaveBeenCalledWith('2026-04-20', 7);
	});

	it('loadData con error 400 FECHA_FUTURA_INVALIDA: dispara toast + setError', () => {
		const errorResponse = new HttpErrorResponse({
			error: { errorCode: 'FECHA_FUTURA_INVALIDA' },
			status: 400,
			statusText: 'Bad Request',
		});
		api.obtenerDiagnostico.mockReturnValueOnce(throwError(() => errorResponse));

		facade.loadData();

		expect(store.loading()).toBe(false);
		expect(store.error()).toBe('FECHA_FUTURA_INVALIDA');
		expect(errorHandler.showError).toHaveBeenCalledWith(
			'Diagnóstico del día',
			expect.stringContaining('posterior a hoy'),
		);
	});

	it('loadData con error 500 desconocido: setError(UNKNOWN) + toast genérico', () => {
		api.obtenerDiagnostico.mockReturnValueOnce(throwError(() => new Error('boom')));

		facade.loadData();

		expect(store.loading()).toBe(false);
		expect(store.error()).toBe('UNKNOWN');
		expect(errorHandler.showError).toHaveBeenCalledWith(
			'Diagnóstico del día',
			expect.stringContaining('No se pudo'),
		);
	});

	it('setFecha actualiza el store y dispara loadData', () => {
		facade.setFecha('2026-04-15');

		expect(store.fechaConsulta()).toBe('2026-04-15');
		expect(api.obtenerDiagnostico).toHaveBeenCalledWith('2026-04-15', null);
	});

	it('refresh re-llama loadData con los filtros actuales', () => {
		store.setFechaConsulta('2026-04-15');
		facade.refresh();

		expect(api.obtenerDiagnostico).toHaveBeenCalledWith('2026-04-15', null);
	});

	describe('reencolar', () => {
		it('no llama al API si la lista de ids está vacía', () => {
			facade.reencolar([]);

			expect(api.reencolar).not.toHaveBeenCalled();
		});

		it('encolados > 0: muestra toast de éxito y refresca', () => {
			api.reencolar.mockReturnValueOnce(
				of({ encolados: 2, rechazados: 0, detalle: [] }),
			);

			facade.reencolar([1, 2]);

			expect(api.reencolar).toHaveBeenCalledWith([1, 2]);
			expect(errorHandler.showSuccess).toHaveBeenCalledWith(
				'Reencolado',
				expect.stringContaining('2 correo(s) encolado(s)'),
			);
			// loadData() vuelve a pegarle al diagnóstico tras reencolar.
			expect(api.obtenerDiagnostico).toHaveBeenCalled();
		});

		it('encolados=0 y rechazados>0: muestra warning en vez de éxito', () => {
			api.reencolar.mockReturnValueOnce(
				of({ encolados: 0, rechazados: 3, detalle: [] }),
			);

			facade.reencolar([1, 2, 3]);

			expect(errorHandler.showWarning).toHaveBeenCalled();
			expect(errorHandler.showSuccess).not.toHaveBeenCalled();
		});

		it('una segunda solicitud mientras la primera sigue en vuelo se ignora (#188)', () => {
			const inFlight$ = new Subject<{ encolados: number; rechazados: number; detalle: never[] }>();
			api.reencolar.mockReturnValueOnce(inFlight$);

			facade.reencolar([1]);
			facade.reencolar([1]);
			expect(api.reencolar).toHaveBeenCalledTimes(1);
			expect(facade.reencolando()).toBe(true);

			inFlight$.next({ encolados: 1, rechazados: 0, detalle: [] });
			inFlight$.complete();
			expect(facade.reencolando()).toBe(false);

			api.reencolar.mockReturnValueOnce(of({ encolados: 1, rechazados: 0, detalle: [] }));
			facade.reencolar([1]);
			expect(api.reencolar).toHaveBeenCalledTimes(2);
		});

		it('error del API: muestra toast de error y no refresca', () => {
			api.reencolar.mockReturnValueOnce(throwError(() => new Error('boom')));
			api.obtenerDiagnostico.mockClear();

			facade.reencolar([1]);

			expect(errorHandler.showError).toHaveBeenCalledWith(
				'Reencolado',
				expect.stringContaining('No se pudo reencolar'),
			);
			expect(api.obtenerDiagnostico).not.toHaveBeenCalled();
		});
	});
});
