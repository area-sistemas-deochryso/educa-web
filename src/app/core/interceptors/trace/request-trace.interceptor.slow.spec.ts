// * Tests for the request trace interceptor — qué peticiones lentas llegan al monitor de errores.
// #region Imports
import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SlowRequestClassifier, type SlowRequestVerdict } from '@core/services/connectivity';
import { ErrorReporterService } from '@core/services/error';
import { requestTraceInterceptor } from './request-trace.interceptor';

// #endregion
// #region Implementation
describe('requestTraceInterceptor — peticiones lentas', () => {
	let httpClient: HttpClient;
	let httpMock: HttpTestingController;
	let reporter: { reportHttpError: ReturnType<typeof vi.fn>; reportSlowRequest: ReturnType<typeof vi.fn> };
	let watch: { settle: ReturnType<typeof vi.fn>; dispose: ReturnType<typeof vi.fn> };
	let clock = 0;

	function setVerdict(verdict: SlowRequestVerdict): void {
		watch.settle.mockResolvedValue(verdict);
	}

	/** Deja correr los `.then` del veredicto antes de comprobar qué se reportó. */
	const flushMicrotasks = () => Promise.resolve().then(() => Promise.resolve());

	beforeEach(() => {
		clock = 0;
		vi.spyOn(performance, 'now').mockImplementation(() => clock);
		reporter = { reportHttpError: vi.fn(), reportSlowRequest: vi.fn() };
		watch = { settle: vi.fn().mockResolvedValue('slow-endpoint'), dispose: vi.fn() };

		TestBed.configureTestingModule({
			providers: [
				provideHttpClient(withInterceptors([requestTraceInterceptor])),
				provideHttpClientTesting(),
				{ provide: ErrorReporterService, useValue: reporter },
				{ provide: SlowRequestClassifier, useValue: { watch: () => watch } },
			],
		});
		httpClient = TestBed.inject(HttpClient);
		httpMock = TestBed.inject(HttpTestingController);
	});

	afterEach(() => {
		httpMock.verify();
		vi.restoreAllMocks();
	});

	it('una petición rápida no se reporta y cancela el sondeo pendiente', async () => {
		httpClient.get('/api/rapida').subscribe();
		clock = 300;
		httpMock.expectOne('/api/rapida').flush({});
		await flushMicrotasks();

		expect(watch.dispose).toHaveBeenCalled();
		expect(watch.settle).not.toHaveBeenCalled();
		expect(reporter.reportSlowRequest).not.toHaveBeenCalled();
	});

	it('lenta y exitosa con el backend sano al sondearlo → se reporta como lentitud del endpoint', async () => {
		setVerdict('slow-endpoint');
		httpClient.get('/api/lenta').subscribe();
		clock = 8_500;
		httpMock.expectOne('/api/lenta').flush({});
		await flushMicrotasks();

		expect(reporter.reportSlowRequest).toHaveBeenCalledTimes(1);
		expect(reporter.reportSlowRequest.mock.calls[0].slice(0, 4)).toEqual(['GET', '/api/lenta', 200, 8_500]);
	});

	it.each<SlowRequestVerdict>(['backend-wake', 'offline'])(
		'lenta y exitosa con veredicto %s → no genera ruido en el monitor',
		async (verdict) => {
			setVerdict(verdict);
			httpClient.get('/api/lenta').subscribe();
			clock = 12_000;
			httpMock.expectOne('/api/lenta').flush({});
			await flushMicrotasks();

			expect(reporter.reportSlowRequest).not.toHaveBeenCalled();
			expect(reporter.reportHttpError).not.toHaveBeenCalled();
		},
	);

	it('lenta y fallida con respuesta HTTP (503) → se reporta siempre, sin esperar al sondeo', async () => {
		setVerdict('backend-wake');
		httpClient.get('/api/rota').subscribe({ error: () => undefined });
		clock = 3_000;
		httpMock.expectOne('/api/rota').flush('x', { status: 503, statusText: 'Service Unavailable' });
		await flushMicrotasks();

		expect(watch.settle).not.toHaveBeenCalled();
		expect(reporter.reportHttpError).toHaveBeenCalledTimes(1);
		expect(reporter.reportHttpError.mock.calls[0].slice(0, 4)).toEqual([503, '/api/rota', 'GET', 'SLOW_REQUEST_FAILED']);
	});

	it('lenta y sin respuesta (status 0) con el backend sano → se reporta; en cold-start no', async () => {
		setVerdict('slow-endpoint');
		httpClient.get('/api/corte').subscribe({ error: () => undefined });
		clock = 9_000;
		httpMock.expectOne('/api/corte').error(new ProgressEvent('error'));
		await flushMicrotasks();
		expect(reporter.reportHttpError).toHaveBeenCalledTimes(1);
		expect(reporter.reportHttpError.mock.calls[0].slice(0, 4)).toEqual([0, '/api/corte', 'GET', 'SLOW_REQUEST_FAILED']);

		reporter.reportHttpError.mockClear();
		setVerdict('backend-wake');
		clock = 0;
		httpClient.get('/api/corte2').subscribe({ error: () => undefined });
		clock = 9_000;
		httpMock.expectOne('/api/corte2').error(new ProgressEvent('error'));
		await flushMicrotasks();
		expect(reporter.reportHttpError).not.toHaveBeenCalled();
	});

	it('una petición cancelada por el cliente (unsubscribe) no se reporta aunque haya tardado', async () => {
		setVerdict('slow-endpoint');
		const subscription = httpClient.get('/api/cancelada').subscribe();
		clock = 6_000;
		subscription.unsubscribe();
		await flushMicrotasks();

		expect(watch.settle).not.toHaveBeenCalled();
		expect(reporter.reportHttpError).not.toHaveBeenCalled();
		expect(reporter.reportSlowRequest).not.toHaveBeenCalled();
		expect(httpMock.expectOne('/api/cancelada').cancelled).toBe(true);
	});
});
// #endregion
