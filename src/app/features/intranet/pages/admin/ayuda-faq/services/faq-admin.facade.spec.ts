// #region Imports
import { HttpErrorResponse } from '@angular/common/http';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { environment } from '@config/environment';
import { ErrorHandlerService } from '@core/services/error';
import { WalFacadeHelper } from '@core/services/wal';

import { ActualizarFaqRequest, CrearFaqRequest, FaqAdminDto } from '../models/faq-admin.models';
import { FaqAdminFacade } from './faq-admin.facade';
// #endregion

const FAQ_ADMIN_API = `${environment.apiUrl}/api/admin/faq`;

interface CapturedConfig {
	operation: 'CREATE' | 'UPDATE' | 'DELETE';
	onCommit: (result: unknown) => void;
	onError: (err: unknown) => void;
}

const faq = (overrides: Partial<FaqAdminDto> = {}): FaqAdminDto => ({
	id: 1,
	pregunta: '¿Cómo cambio mi contraseña?',
	respuesta: 'Ve a...',
	categoria: 'Cuenta',
	palabrasClave: null,
	capabilityId: null,
	capabilityCodigo: null,
	estado: true,
	wizard: null,
	rowVersion: 'AAAA',
	...overrides,
});

describe('FaqAdminFacade', () => {
	let facade: FaqAdminFacade;
	let httpMock: HttpTestingController;
	let walHelper: { execute: ReturnType<typeof vi.fn> };
	let errorHandler: {
		showSuccess: ReturnType<typeof vi.fn>;
		showError: ReturnType<typeof vi.fn>;
		showWarning: ReturnType<typeof vi.fn>;
	};

	beforeEach(() => {
		walHelper = { execute: vi.fn() };
		errorHandler = { showSuccess: vi.fn(), showError: vi.fn(), showWarning: vi.fn() };

		TestBed.configureTestingModule({
			providers: [
				FaqAdminFacade,
				provideHttpClient(),
				provideHttpClientTesting(),
				{ provide: WalFacadeHelper, useValue: walHelper },
				{ provide: ErrorHandlerService, useValue: errorHandler },
			],
		});

		facade = TestBed.inject(FaqAdminFacade);
		httpMock = TestBed.inject(HttpTestingController);
	});

	function captureConfig(): CapturedConfig {
		expect(walHelper.execute).toHaveBeenCalled();
		return walHelper.execute.mock.calls[
			walHelper.execute.mock.calls.length - 1
		][0] as CapturedConfig;
	}

	// #region Load — activas e inactivas
	it('load() trae FAQ activas e inactivas (a diferencia del listado público)', () => {
		facade.load();
		const req = httpMock.expectOne(FAQ_ADMIN_API);
		req.flush([faq({ id: 1, estado: true }), faq({ id: 2, estado: false })]);

		expect(facade.faqs()).toHaveLength(2);
		expect(facade.faqs().some((f) => !f.estado)).toBe(true);
	});

	it('error de red deja faqs vacío y marca error()', () => {
		facade.load();
		const req = httpMock.expectOne(FAQ_ADMIN_API);
		req.flush('fail', { status: 500, statusText: 'Server Error' });

		expect(facade.error()).toBe(true);
		expect(facade.faqs()).toEqual([]);
	});
	// #endregion

	// #region Crear
	it('crear() sin wizard llama wal.execute con operation CREATE', () => {
		const request: CrearFaqRequest = {
			pregunta: 'Nueva pregunta',
			respuesta: 'Nueva respuesta',
			categoria: null,
			palabrasClave: null,
			capabilityId: null,
			wizard: null,
		};
		const onSuccess = vi.fn();

		facade.crear(request, onSuccess);
		const cfg = captureConfig();
		expect(cfg.operation).toBe('CREATE');

		const created = faq({ id: 10, pregunta: 'Nueva pregunta', wizard: null });
		cfg.onCommit(created);

		expect(facade.faqs()[0]).toEqual(created);
		expect(onSuccess).toHaveBeenCalled();
	});

	it('crear() con wizard de 2+ pasos preserva el orden al recibir la respuesta', () => {
		const request: CrearFaqRequest = {
			pregunta: '¿Cómo registro asistencia?',
			respuesta: 'Ve a...',
			categoria: 'Asistencia',
			palabrasClave: null,
			capabilityId: null,
			wizard: {
				titulo: 'Registrar asistencia',
				pasos: [
					{ orden: 1, texto: 'Paso 1', imagenUrl: null },
					{ orden: 2, texto: 'Paso 2', imagenUrl: 'https://x/img2.png' },
				],
			},
		};
		const onSuccess = vi.fn();

		facade.crear(request, onSuccess);
		const cfg = captureConfig();

		const created = faq({ id: 11, wizard: request.wizard });
		cfg.onCommit(created);

		expect(facade.faqs()[0].wizard?.pasos.map((p) => p.orden)).toEqual([1, 2]);
		expect(facade.faqs()[0].wizard?.pasos.map((p) => p.texto)).toEqual(['Paso 1', 'Paso 2']);
	});

	it('crear() sin capability de gating (null) queda visible a todos', () => {
		const request: CrearFaqRequest = {
			pregunta: 'Genérica',
			respuesta: 'Respuesta',
			categoria: null,
			palabrasClave: null,
			capabilityId: null,
			wizard: null,
		};

		facade.crear(request, vi.fn());
		const cfg = captureConfig();
		const created = faq({ id: 12, capabilityId: null, capabilityCodigo: null });
		cfg.onCommit(created);

		expect(facade.faqs()[0].capabilityId).toBeNull();
	});

	it('crear() con error de servidor no agrega el FAQ y muestra error, sin romper el listado existente', () => {
		facade.load();
		httpMock.expectOne(FAQ_ADMIN_API).flush([faq({ id: 1 })]);

		const request: CrearFaqRequest = {
			pregunta: 'Otra',
			respuesta: 'x',
			categoria: null,
			palabrasClave: null,
			capabilityId: null,
			wizard: null,
		};
		const onSuccess = vi.fn();

		facade.crear(request, onSuccess);
		const cfg = captureConfig();
		cfg.onError(new HttpErrorResponse({ status: 500 }));

		expect(facade.faqs()).toHaveLength(1);
		expect(facade.saving()).toBe(false);
		expect(errorHandler.showError).toHaveBeenCalled();
		expect(onSuccess).not.toHaveBeenCalled();
	});

	it('crear() con error 403 muestra el mensaje de permiso específico', () => {
		const request: CrearFaqRequest = {
			pregunta: 'x',
			respuesta: 'y',
			categoria: null,
			palabrasClave: null,
			capabilityId: null,
			wizard: null,
		};

		facade.crear(request, vi.fn());
		const cfg = captureConfig();
		cfg.onError(new HttpErrorResponse({ status: 403 }));

		expect(errorHandler.showError).toHaveBeenCalledWith(
			'No se pudo crear',
			'No tienes permiso para administrar FAQ.',
		);
	});
	// #endregion

	// #region Actualizar — reemplazo en bloque del wizard
	it('actualizar() reemplaza el wizard en bloque (agregar/quitar pasos)', () => {
		facade.load();
		httpMock.expectOne(FAQ_ADMIN_API).flush([
			faq({
				id: 1,
				wizard: {
					titulo: null,
					pasos: [{ orden: 1, texto: 'Viejo paso único', imagenUrl: null }],
				},
			}),
		]);

		const request: ActualizarFaqRequest = {
			pregunta: '¿Cómo cambio mi contraseña?',
			respuesta: 'Ve a...',
			categoria: 'Cuenta',
			palabrasClave: null,
			capabilityId: null,
			wizard: {
				titulo: 'Nuevo wizard',
				pasos: [
					{ orden: 1, texto: 'Paso nuevo 1', imagenUrl: null },
					{ orden: 2, texto: 'Paso nuevo 2', imagenUrl: null },
				],
			},
			rowVersion: 'AAAA',
		};

		facade.actualizar(1, request, vi.fn());
		const cfg = captureConfig();
		expect(cfg.operation).toBe('UPDATE');

		const updated = faq({ id: 1, wizard: request.wizard, rowVersion: 'BBBB' });
		cfg.onCommit(updated);

		expect(facade.faqs()[0].wizard?.pasos).toHaveLength(2);
		expect(facade.faqs()[0].wizard?.titulo).toBe('Nuevo wizard');
	});

	it('actualizar() con conflicto 409 muestra warning y recarga', () => {
		const request: ActualizarFaqRequest = {
			pregunta: 'x',
			respuesta: 'y',
			categoria: null,
			palabrasClave: null,
			capabilityId: null,
			wizard: null,
			rowVersion: 'STALE',
		};

		facade.actualizar(1, request, vi.fn());
		const cfg = captureConfig();

		cfg.onError(new HttpErrorResponse({ status: 409 }));

		expect(errorHandler.showWarning).toHaveBeenCalled();
		httpMock.expectOne(FAQ_ADMIN_API).flush([]);
	});

	it('actualizar() con error genérico (no 409) muestra error y NO recarga el listado', () => {
		const request: ActualizarFaqRequest = {
			pregunta: 'x',
			respuesta: 'y',
			categoria: null,
			palabrasClave: null,
			capabilityId: null,
			wizard: null,
			rowVersion: 'AAAA',
		};

		facade.actualizar(1, request, vi.fn());
		const cfg = captureConfig();
		cfg.onError(new HttpErrorResponse({ status: 500 }));

		expect(errorHandler.showError).toHaveBeenCalled();
		expect(errorHandler.showWarning).not.toHaveBeenCalled();
		httpMock.expectNone(FAQ_ADMIN_API);
	});
	// #endregion

	// #region Eliminar
	it('eliminar() la saca del listado local tras confirmar el server', () => {
		facade.load();
		httpMock.expectOne(FAQ_ADMIN_API).flush([faq({ id: 1 }), faq({ id: 2 })]);

		facade.eliminar(faq({ id: 1 }), vi.fn());
		const cfg = captureConfig();
		expect(cfg.operation).toBe('DELETE');

		cfg.onCommit(undefined);

		expect(facade.faqs().map((f) => f.id)).toEqual([2]);
	});

	it('eliminar() con error de servidor mantiene el FAQ en el listado y muestra error', () => {
		facade.load();
		httpMock.expectOne(FAQ_ADMIN_API).flush([faq({ id: 1 }), faq({ id: 2 })]);

		const onSuccess = vi.fn();
		facade.eliminar(faq({ id: 1 }), onSuccess);
		const cfg = captureConfig();
		cfg.onError(new HttpErrorResponse({ status: 500 }));

		expect(facade.faqs().map((f) => f.id)).toEqual([1, 2]);
		expect(errorHandler.showError).toHaveBeenCalled();
		expect(onSuccess).not.toHaveBeenCalled();
	});
	// #endregion
	// #region Capturas
	it('subirImagenes() manda los archivos y el modo de nombre al endpoint de imágenes', () => {
		const archivos = [new File(['a'], 'v2-uno.jpg'), new File(['b'], 'v2-dos.jpg')];
		const onSuccess = vi.fn();

		facade.subirImagenes(archivos, false, onSuccess);
		const cfg = walHelper.execute.mock.calls[0][0] as CapturedConfig & { endpoint: string; http$: () => import('rxjs').Observable<unknown> };
		expect(cfg.endpoint).toBe(`${FAQ_ADMIN_API}/imagenes`);
		expect(facade.subiendoImagen()).toBe(true);

		cfg.http$().subscribe();
		const req = httpMock.expectOne(`${FAQ_ADMIN_API}/imagenes`);
		const body = req.request.body as FormData;
		expect(body.getAll('archivos').map((f) => (f as File).name)).toEqual(['v2-uno.jpg', 'v2-dos.jpg']);
		expect(body.get('nombreUnico')).toBe('false');

		const subidas = [{ fileName: 'v2-uno.jpg', url: 'https://almacen.test/ayuda-faq/v2-uno.jpg' }];
		cfg.onCommit(subidas);
		expect(facade.subiendoImagen()).toBe(false);
		expect(onSuccess).toHaveBeenCalledWith(subidas);
		expect(errorHandler.showSuccess).toHaveBeenCalled();
	});

	it('subirImagenes() con rechazo del servidor muestra su motivo y no llama al callback', () => {
		const onSuccess = vi.fn();

		facade.subirImagenes([new File(['x'], 'falsa.jpg')], true, onSuccess);
		captureConfig().onError(
			new HttpErrorResponse({ status: 400, error: { detail: '«falsa.jpg» no es una imagen válida.' } }),
		);

		expect(facade.subiendoImagen()).toBe(false);
		expect(errorHandler.showError).toHaveBeenCalledWith('No se pudo subir', '«falsa.jpg» no es una imagen válida.');
		expect(onSuccess).not.toHaveBeenCalled();
	});
	// #endregion
});
