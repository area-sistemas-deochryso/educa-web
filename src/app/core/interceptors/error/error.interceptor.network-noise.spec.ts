// * Tests for error interceptor — un fallo sin respuesta (status 0) solo se reporta si el backend estaba despierto.
// #region Imports
import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SlowRequestClassifier, type SlowRequestVerdict } from '@core/services/connectivity';
import { ErrorHandlerService, ErrorReporterService } from '@core/services/error';
// eslint-disable-next-line layer-enforcement/imports-error -- DEBT: AuthApiService is internal to auth/
import { AuthApiService } from '@core/services/auth/auth-api.service';
import { ForceLogoutSignal } from '@core/services/session';
import { errorInterceptor, resetErrorInterceptorState } from './error.interceptor';

// #endregion
// #region Tests
describe('errorInterceptor — ruido de red', () => {
	let httpClient: HttpClient;
	let httpMock: HttpTestingController;
	let reporter: { reportHttpError: ReturnType<typeof vi.fn> };
	let verdict: SlowRequestVerdict;

	const flushMicrotasks = () => Promise.resolve().then(() => Promise.resolve());

	beforeEach(() => {
		resetErrorInterceptorState();
		verdict = 'slow-endpoint';
		reporter = { reportHttpError: vi.fn() };
		vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);

		TestBed.configureTestingModule({
			providers: [
				provideHttpClient(withInterceptors([errorInterceptor])),
				provideHttpClientTesting(),
				{ provide: ErrorHandlerService, useValue: { handleHttpError: vi.fn(), showError: vi.fn(), showWarning: vi.fn() } },
				{ provide: ErrorReporterService, useValue: reporter },
				{ provide: AuthApiService, useValue: { refresh: vi.fn() } },
				{ provide: ForceLogoutSignal, useValue: { emit: vi.fn() } },
				{ provide: SlowRequestClassifier, useValue: { verdictNow: () => Promise.resolve(verdict) } },
			],
		});
		httpClient = TestBed.inject(HttpClient);
		httpMock = TestBed.inject(HttpTestingController);
	});

	afterEach(() => {
		httpMock.verify();
		vi.restoreAllMocks();
	});

	it('status 0 con el backend respondiendo → se reporta', async () => {
		httpClient.get('/api/datos').subscribe({ error: () => undefined });
		httpMock.expectOne('/api/datos').error(new ProgressEvent('error'));
		await flushMicrotasks();

		expect(reporter.reportHttpError).toHaveBeenCalledTimes(1);
		expect(reporter.reportHttpError.mock.calls[0][0]).toBe(0);
	});

	it('status 0 durante un cold-start o reinicio → no se reporta', async () => {
		verdict = 'backend-wake';
		httpClient.get('/api/datos').subscribe({ error: () => undefined });
		httpMock.expectOne('/api/datos').error(new ProgressEvent('error'));
		await flushMicrotasks();

		expect(reporter.reportHttpError).not.toHaveBeenCalled();
	});

	it('un 5xx se reporta siempre, aunque el backend esté despertando', async () => {
		verdict = 'backend-wake';
		httpClient.get('/api/datos', { headers: { 'X-Skip-Error-Toast': '1' } }).subscribe({ error: () => undefined });
		httpMock.expectOne('/api/datos').flush('x', { status: 500, statusText: 'Server Error' });
		await flushMicrotasks();

		expect(reporter.reportHttpError).toHaveBeenCalledTimes(1);
		expect(reporter.reportHttpError.mock.calls[0][0]).toBe(500);
	});

	it('en una URL de sesión (login) el status 0 también pasa por el clasificador', async () => {
		verdict = 'backend-wake';
		httpClient.post('/api/Auth/login', {}).subscribe({ error: () => undefined });
		httpMock.expectOne('/api/Auth/login').error(new ProgressEvent('error'));
		await flushMicrotasks();

		expect(reporter.reportHttpError).not.toHaveBeenCalled();
	});
});
// #endregion
