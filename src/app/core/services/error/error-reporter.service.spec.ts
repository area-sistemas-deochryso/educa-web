// #region Imports
import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { environment } from '@config/environment';
import { ErrorReporterService } from './error-reporter.service';
import { ActivityTrackerService } from './activity-tracker.service';
import { BreadcrumbTrackerService } from './breadcrumb-tracker.service';
import { ClientMetricsBufferService } from './client-metrics-buffer.service';
// #endregion

// #region Mocks

vi.mock('./error-reporter-outbox.helper', () => ({
	saveReportToOutbox: vi.fn().mockResolvedValue(undefined),
	readPendingReports: vi.fn().mockResolvedValue([]),
	removeReportFromOutbox: vi.fn().mockResolvedValue(undefined),
	updateOutboxMeta: vi.fn().mockResolvedValue(undefined),
	MAX_PENDING: 50,
}));

let swBuildPayload: ((opts: { url: string }) => unknown) | null = null;
let swSavePending: ((payload: unknown) => void) | null = null;
vi.mock('./error-reporter-sw.helper', () => ({
	createSwRevalidationListener: vi.fn((
		_isBrowser: boolean,
		buildPayload: (opts: { url: string }) => unknown,
		savePending: (payload: unknown) => void,
	) => {
		swBuildPayload = buildPayload;
		swSavePending = savePending;
		return () => {};
	}),
}));

import {
	saveReportToOutbox,
	readPendingReports,
	removeReportFromOutbox,
	updateOutboxMeta,
} from './error-reporter-outbox.helper';
import {
	type OutboxMeta, OUTBOX_FLUSH_MAX_PER_MINUTE, OUTBOX_MAX_ATTEMPTS, OUTBOX_TTL_MS,
} from './error-reporter-outbox-policy.helper';

const ENDPOINT = '/api/sistema/errors';

function createActivityMock() {
	return {
		getBreadcrumbs: vi.fn().mockReturnValue([]),
		track: vi.fn(),
	};
}

function freshMeta(over: Partial<OutboxMeta> = {}): OutboxMeta {
	return { queuedAt: Date.now(), attempts: 0, nextAttemptAt: 0, ...over };
}

function pendingPayload(over: Record<string, unknown> = {}) {
	return {
		correlationId: null, origen: 'BACKEND' as const, mensaje: 'pending', stackTrace: null,
		url: '/api/test', httpMethod: 'GET', httpStatus: 500, errorCode: null,
		severidad: 'ERROR' as const, plataforma: 'WEB' as const, userAgent: 'test',
		sourceLocation: null, requestBody: null, responseBody: null, breadcrumbs: [], clientEnvironment: null,
		...over,
	};
}

// #endregion

// #region Tests
describe('ErrorReporterService', () => {
	let service: ErrorReporterService;
	let httpMock: HttpTestingController;
	let activityMock: ReturnType<typeof createActivityMock>;
	let breadcrumbMock: {
		onHttpError: ReturnType<typeof vi.fn>;
		onClientError: ReturnType<typeof vi.fn>;
		trackHttp: ReturnType<typeof vi.fn>;
		reset: ReturnType<typeof vi.fn>;
	};

	beforeEach(() => {
		vi.useFakeTimers();
		vi.mocked(saveReportToOutbox).mockClear();
		vi.mocked(readPendingReports).mockClear().mockResolvedValue([]);
		vi.mocked(removeReportFromOutbox).mockClear();
		vi.mocked(updateOutboxMeta).mockClear();

		activityMock = createActivityMock();
		breadcrumbMock = { onHttpError: vi.fn(), onClientError: vi.fn(), trackHttp: vi.fn(), reset: vi.fn() };

		TestBed.configureTestingModule({
			providers: [
				provideHttpClient(withInterceptors([])),
				provideHttpClientTesting(),
				ErrorReporterService,
				{ provide: ActivityTrackerService, useValue: activityMock },
				{ provide: BreadcrumbTrackerService, useValue: breadcrumbMock },
				{ provide: ClientMetricsBufferService, useValue: { drain: vi.fn().mockReturnValue([]), destroy: vi.fn() } },
			],
		});

		httpMock = TestBed.inject(HttpTestingController);
		service = TestBed.inject(ErrorReporterService);
	});

	afterEach(() => {
		httpMock.verify();
		vi.useRealTimers();
	});

	// #region reportHttpError — payload shape
	describe('reportHttpError — payload shape', () => {
		it('sends POST to errors endpoint with correct payload shape', () => {
			service.reportHttpError(500, '/api/test/resource', 'GET', 'ERR001', 'corr-1');

			const req = httpMock.expectOne(ENDPOINT);
			expect(req.request.method).toBe('POST');

			const body = req.request.body;
			expect(body.httpStatus).toBe(500);
			expect(body.httpMethod).toBe('GET');
			expect(body.errorCode).toBe('ERR001');
			expect(body.correlationId).toBe('corr-1');
			expect(body.breadcrumbs).toEqual([]);
			expect(body.plataforma).toBe('WEB');
			expect(body.userAgent).toBeTruthy();
			req.flush({});
		});

		it('classifies 500 as BACKEND origin with CRITICAL severity', () => {
			service.reportHttpError(500, '/api/foo');

			const req = httpMock.expectOne(ENDPOINT);
			expect(req.request.body.origen).toBe('BACKEND');
			expect(req.request.body.severidad).toBe('CRITICAL');
			req.flush({});
		});

		it('classifies 400 as FRONTEND origin with ERROR severity', () => {
			service.reportHttpError(400, '/api/foo');

			const req = httpMock.expectOne(ENDPOINT);
			expect(req.request.body.origen).toBe('FRONTEND');
			expect(req.request.body.severidad).toBe('ERROR');
			req.flush({});
		});

		it('classifies status 0 as NETWORK origin with CRITICAL severity', () => {
			service.reportHttpError(0, '/api/foo');

			const req = httpMock.expectOne(ENDPOINT);
			expect(req.request.body.origen).toBe('NETWORK');
			expect(req.request.body.severidad).toBe('CRITICAL');
			req.flush({});
		});

		it('includes X-Skip-Error-Toast header', () => {
			service.reportHttpError(500, '/api/foo');

			const req = httpMock.expectOne(ENDPOINT);
			expect(req.request.headers.get('X-Skip-Error-Toast')).toBe('true');
			req.flush({});
		});
	});
	// #endregion

	// #region Reporting switch
	describe('environment.reportErrors', () => {
		afterEach(() => {
			environment.reportErrors = true;
		});

		it('does not report any kind of error when the environment turns reporting off (dev builds)', () => {
			environment.reportErrors = false;

			service.reportHttpError(502, '/api/Auth/logout');
			service.reportSlowRequest('GET', '/api/Auth/sessions', 200, 2500);
			service.reportClientError('boom');

			httpMock.expectNone(ENDPOINT);
		});

		it('reports normally when reporting is on', () => {
			service.reportHttpError(502, '/api/Auth/logout');

			const reqs = httpMock.match(ENDPOINT);
			expect(reqs.length).toBe(1);
			reqs.forEach((r) => r.flush({}));
		});
	});
	// #endregion

	// #region Rate limiting
	describe('rate limiting (canReport)', () => {
		it('allows up to 5 reports per minute', () => {
			for (let i = 0; i < 5; i++) {
				service.reportHttpError(500, `/api/resource-${i}`);
			}
			const reqs = httpMock.match(ENDPOINT);
			expect(reqs.length).toBe(5);
			reqs.forEach((r) => r.flush({}));
		});

		it('blocks the 6th report within the same minute', () => {
			for (let i = 0; i < 6; i++) {
				service.reportHttpError(500, `/api/resource-${i}`);
			}
			const reqs = httpMock.match(ENDPOINT);
			expect(reqs.length).toBe(5);
			reqs.forEach((r) => r.flush({}));
		});

		it('resets the counter after 60 seconds', () => {
			for (let i = 0; i < 5; i++) {
				service.reportHttpError(500, `/api/r-${i}`);
			}
			httpMock.match(ENDPOINT).forEach((r) => r.flush({}));

			vi.advanceTimersByTime(60_001);

			service.reportHttpError(500, '/api/after-reset');
			const reqs = httpMock.match(ENDPOINT);
			expect(reqs.length).toBe(1);
			reqs.forEach((r) => r.flush({}));
		});
	});
	// #endregion

	// #region Dedup
	describe('dedup', () => {
		it('deduplicates same URL + status within 5 seconds', () => {
			service.reportHttpError(500, '/api/dup');
			service.reportHttpError(500, '/api/dup');
			service.reportHttpError(500, '/api/dup');

			const reqs = httpMock.match(ENDPOINT);
			expect(reqs.length).toBe(1);
			reqs.forEach((r) => r.flush({}));
		});

		it('allows same URL + status after 5 seconds', () => {
			service.reportHttpError(500, '/api/dup');
			httpMock.match(ENDPOINT).forEach((r) => r.flush({}));

			vi.advanceTimersByTime(5_001);

			service.reportHttpError(500, '/api/dup');
			const reqs = httpMock.match(ENDPOINT);
			expect(reqs.length).toBe(1);
			reqs.forEach((r) => r.flush({}));
		});

		it('allows same URL with different status immediately', () => {
			service.reportHttpError(500, '/api/dup');
			service.reportHttpError(400, '/api/dup');

			const reqs = httpMock.match(ENDPOINT);
			expect(reqs.length).toBe(2);
			reqs.forEach((r) => r.flush({}));
		});
	});
	// #endregion

	// #region Anti-loop
	describe('anti-loop', () => {
		it('never reports errors from own endpoint', () => {
			service.reportHttpError(500, '/api/sistema/errors');

			httpMock.expectNone(ENDPOINT);
		});
	});
	// #endregion

	// #region 429 filter
	describe('429 filter', () => {
		it('never reports HTTP 429 errors', () => {
			service.reportHttpError(429, '/api/some-endpoint');

			httpMock.expectNone(ENDPOINT);
		});
	});
	// #endregion

	// #region reportSlowRequest
	describe('reportSlowRequest', () => {
		it('sends with NETWORK origin, SLOW_REQUEST code, WARNING severity', () => {
			service.reportSlowRequest('GET', '/api/slow', 200, 15000, 'corr-slow');

			const req = httpMock.expectOne(ENDPOINT);
			const body = req.request.body;
			expect(body.origen).toBe('NETWORK');
			expect(body.errorCode).toBe('SLOW_REQUEST');
			expect(body.severidad).toBe('WARNING');
			expect(body.correlationId).toBe('corr-slow');
			expect(body.mensaje).toContain('15000ms');
			req.flush({});
		});

		it('deduplicates slow requests for same URL within 5s', () => {
			service.reportSlowRequest('GET', '/api/slow', 200, 12000);
			service.reportSlowRequest('GET', '/api/slow', 200, 13000);

			const reqs = httpMock.match(ENDPOINT);
			expect(reqs.length).toBe(1);
			reqs.forEach((r) => r.flush({}));
		});
	});
	// #endregion

	// #region reportClientError
	describe('reportClientError', () => {
		it('sends with FRONTEND origin, CRITICAL severity', () => {
			service.reportClientError('Unhandled TypeError', 'Error stack trace');

			const req = httpMock.expectOne(ENDPOINT);
			const body = req.request.body;
			expect(body.origen).toBe('FRONTEND');
			expect(body.severidad).toBe('CRITICAL');
			expect(body.mensaje).toBe('Unhandled TypeError');
			expect(body.stackTrace).toBe('Error stack trace');
			req.flush({});
		});

		it('truncates message to 500 characters', () => {
			const longMsg = 'x'.repeat(600);
			service.reportClientError(longMsg);

			const req = httpMock.expectOne(ENDPOINT);
			expect(req.request.body.mensaje.length).toBe(500);
			req.flush({});
		});

		it('generates a correlationId, shared with the breadcrumb tracker, when none is given', () => {
			service.reportClientError('boom', 'stack', undefined, 'TypeError');

			const req = httpMock.expectOne(ENDPOINT);
			const id = req.request.body.correlationId;
			expect(id).toEqual(expect.any(String));
			expect(breadcrumbMock.onClientError).toHaveBeenCalledWith('TypeError', id);
			req.flush({});
		});

		it('keeps the given correlationId', () => {
			service.reportClientError('boom', 'stack', 'req-1', 'Error');

			const req = httpMock.expectOne(ENDPOINT);
			expect(req.request.body.correlationId).toBe('req-1');
			expect(breadcrumbMock.onClientError).toHaveBeenCalledWith('Error', 'req-1');
			req.flush({});
		});
	});
	// #endregion

	// #region breadcrumb tracker hook (Plan 41 F4b)
	describe('breadcrumb tracker hook', () => {
		it('notifies the tracker on an HTTP error with its correlationId', () => {
			service.reportHttpError(500, '/api/x', 'GET', undefined, 'req-1');

			expect(breadcrumbMock.onHttpError).toHaveBeenCalledWith(500, '/api/x', 'GET', 'req-1');
			httpMock.expectOne(ENDPOINT).flush({});
		});

		it('does not notify the tracker for the error endpoint itself', () => {
			service.reportHttpError(500, ENDPOINT, 'POST', undefined, 'req-1');

			expect(breadcrumbMock.onHttpError).not.toHaveBeenCalled();
		});

		it('resets the tracker on logout', () => {
			service.resetOnLogout();

			expect(breadcrumbMock.reset).toHaveBeenCalledOnce();
		});
	});
	// #endregion

	// #region Offline outbox — send failure
	describe('offline outbox (send failure)', () => {
		it('saves to outbox on non-429 send failure', async () => {
			service.reportHttpError(500, '/api/fail');

			const req = httpMock.expectOne(ENDPOINT);
			req.flush(null, { status: 503, statusText: 'Service Unavailable' });

			await vi.advanceTimersByTimeAsync(0);
			expect(saveReportToOutbox).toHaveBeenCalledTimes(1);
		});

		it('does NOT save to outbox on 429 send failure', async () => {
			service.reportHttpError(500, '/api/fail-429');

			const req = httpMock.expectOne(ENDPOINT);
			req.flush(null, { status: 429, statusText: 'Too Many Requests' });

			await vi.advanceTimersByTimeAsync(0);
			expect(saveReportToOutbox).not.toHaveBeenCalled();
		});
	});
	// #endregion

	// #region flushPending
	describe('flushPending', () => {
		it('reads pending and sends each on periodic flush', async () => {
			const pendingPayload = {
				correlationId: null,
				origen: 'NETWORK' as const,
				mensaje: 'test',
				stackTrace: null,
				url: '/api/test',
				httpMethod: 'GET',
				httpStatus: 0,
				errorCode: null,
				severidad: 'CRITICAL' as const,
				plataforma: 'WEB' as const,
				userAgent: 'test',
				sourceLocation: null,
				requestBody: null,
				responseBody: null,
				breadcrumbs: [],
			};
			vi.mocked(readPendingReports).mockResolvedValue([
				{ key: 1, value: pendingPayload, meta: freshMeta() },
			]);

			// Trigger periodic flush (interval is 30s)
			await vi.advanceTimersByTimeAsync(30_001);

			const reqs = httpMock.match(ENDPOINT);
			expect(reqs.length).toBeGreaterThanOrEqual(1);
			reqs.forEach((r) => r.flush({}));
		});

		it('removes entry from outbox on successful flush', async () => {
			const pendingPayload = {
				correlationId: null,
				origen: 'BACKEND' as const,
				mensaje: 'test error',
				stackTrace: null,
				url: '/api/test',
				httpMethod: 'GET',
				httpStatus: 500,
				errorCode: null,
				severidad: 'CRITICAL' as const,
				plataforma: 'WEB' as const,
				userAgent: 'test',
				sourceLocation: null,
				requestBody: null,
				responseBody: null,
				breadcrumbs: [],
			};
			vi.mocked(readPendingReports).mockResolvedValue([
				{ key: 42, value: pendingPayload, meta: freshMeta() },
			]);

			await vi.advanceTimersByTimeAsync(30_001);

			const reqs = httpMock.match(ENDPOINT);
			expect(reqs.length).toBeGreaterThanOrEqual(1);
			reqs.forEach((r) => r.flush({}));

			await vi.advanceTimersByTimeAsync(0);
			expect(removeReportFromOutbox).toHaveBeenCalledWith(42);
		});
	});
	// #endregion

	// #region flushPending — clasificación, backoff y presupuesto (brief 1040)
	describe('flushPending — outbox sin bucle', () => {
		const TICK = 30_001;

		async function respond(status: number): Promise<void> {
			const req = httpMock.expectOne(ENDPOINT);
			if (status >= 200 && status < 300) req.flush({});
			else req.flush(null, { status, statusText: 'x' });
			await vi.advanceTimersByTimeAsync(0);
		}

		it('descarta una entrada con Mensaje de 510 caracteres tras un 400 (y la reenvía recortada a 500)', async () => {
			vi.mocked(readPendingReports).mockResolvedValue([
				{ key: 7, value: pendingPayload({ mensaje: 'x'.repeat(510) }), meta: freshMeta() },
			]);
			await vi.advanceTimersByTimeAsync(TICK);

			const req = httpMock.expectOne(ENDPOINT);
			expect((req.request.body as { mensaje: string }).mensaje.length).toBe(500);
			req.flush(null, { status: 400, statusText: 'Bad Request' });
			await vi.advanceTimersByTimeAsync(0);

			expect(removeReportFromOutbox).toHaveBeenCalledWith(7);
			expect(updateOutboxMeta).not.toHaveBeenCalled();
		});

		it('408 conserva la entrada con contador (no se descarta como el resto de 4xx)', async () => {
			vi.mocked(readPendingReports).mockResolvedValue([{ key: 3, value: pendingPayload(), meta: freshMeta() }]);
			await vi.advanceTimersByTimeAsync(TICK);
			await respond(408);

			expect(removeReportFromOutbox).not.toHaveBeenCalled();
			expect(updateOutboxMeta).toHaveBeenCalledWith(3, expect.objectContaining({ attempts: 1 }));
		});

		it('conserva con contador y backoff ante 5xx', async () => {
			vi.mocked(readPendingReports).mockResolvedValue([{ key: 4, value: pendingPayload(), meta: freshMeta() }]);
			await vi.advanceTimersByTimeAsync(TICK);
			const before = Date.now();
			await respond(503);

			expect(removeReportFromOutbox).not.toHaveBeenCalled();
			const meta = vi.mocked(updateOutboxMeta).mock.calls[0][1];
			expect(meta.attempts).toBe(1);
			expect(meta.nextAttemptAt).toBeGreaterThan(before);
		});

		it('descarta al llegar al tope de intentos', async () => {
			vi.mocked(readPendingReports).mockResolvedValue([
				{ key: 5, value: pendingPayload(), meta: freshMeta({ attempts: OUTBOX_MAX_ATTEMPTS - 1 }) },
			]);
			await vi.advanceTimersByTimeAsync(TICK);
			await respond(500);

			expect(removeReportFromOutbox).toHaveBeenCalledWith(5);
			expect(updateOutboxMeta).not.toHaveBeenCalled();
		});

		it('descarta por TTL sin hacer request', async () => {
			vi.mocked(readPendingReports).mockResolvedValue([
				{ key: 6, value: pendingPayload(), meta: freshMeta({ queuedAt: Date.now() - OUTBOX_TTL_MS - 1 }) },
			]);
			await vi.advanceTimersByTimeAsync(TICK);

			httpMock.expectNone(ENDPOINT);
			expect(removeReportFromOutbox).toHaveBeenCalledWith(6);
		});

		it('respeta el backoff: no reenvía una entrada cuyo nextAttemptAt es futuro', async () => {
			vi.mocked(readPendingReports).mockResolvedValue([
				{ key: 8, value: pendingPayload(), meta: freshMeta({ attempts: 1, nextAttemptAt: Date.now() + 10 * 60_000 }) },
			]);
			await vi.advanceTimersByTimeAsync(TICK);

			httpMock.expectNone(ENDPOINT);
			expect(removeReportFromOutbox).not.toHaveBeenCalled();
		});

		it('429 descarta esa entrada y corta el ciclo', async () => {
			vi.mocked(readPendingReports).mockResolvedValue([
				{ key: 10, value: pendingPayload(), meta: freshMeta() },
				{ key: 11, value: pendingPayload(), meta: freshMeta() },
			]);
			await vi.advanceTimersByTimeAsync(TICK);
			await respond(429);

			httpMock.expectNone(ENDPOINT);
			expect(removeReportFromOutbox).toHaveBeenCalledWith(10);
			expect(removeReportFromOutbox).not.toHaveBeenCalledWith(11);
		});

		it('reenvía en secuencia: no despacha la siguiente hasta recibir la respuesta', async () => {
			vi.mocked(readPendingReports).mockResolvedValue([
				{ key: 20, value: pendingPayload(), meta: freshMeta() },
				{ key: 21, value: pendingPayload(), meta: freshMeta() },
			]);
			await vi.advanceTimersByTimeAsync(TICK);

			const first = httpMock.match(ENDPOINT);
			expect(first.length).toBe(1);
			first[0].flush({});
			await vi.advanceTimersByTimeAsync(0);
			expect(httpMock.match(ENDPOINT).length).toBe(1);
		});

		it('usa un presupuesto propio por minuto, independiente del de reportes nuevos', async () => {
			const total = OUTBOX_FLUSH_MAX_PER_MINUTE + 3;
			vi.mocked(readPendingReports).mockResolvedValue(
				Array.from({ length: total }, (_, i) => ({ key: 100 + i, value: pendingPayload(), meta: freshMeta() })),
			);
			await vi.advanceTimersByTimeAsync(TICK);

			let sent = 0;
			for (let i = 0; i < total; i++) {
				const reqs = httpMock.match(ENDPOINT);
				if (reqs.length === 0) break;
				sent++;
				reqs[0].flush({});
				await vi.advanceTimersByTimeAsync(0);
			}
			expect(sent).toBe(OUTBOX_FLUSH_MAX_PER_MINUTE);

			// Los reportes nuevos conservan su propio cupo (5/min) aunque el reenvío agotó el suyo.
			service.reportHttpError(500, '/api/nuevo');
			const fresh = httpMock.match(ENDPOINT);
			expect(fresh.length).toBe(1);
			fresh[0].flush({});
		});

		it('un 4xx en el envío directo no se encola en el outbox', async () => {
			service.reportHttpError(500, '/api/fail-400');
			httpMock.expectOne(ENDPOINT).flush(null, { status: 400, statusText: 'Bad Request' });
			await vi.advanceTimersByTimeAsync(0);

			expect(saveReportToOutbox).not.toHaveBeenCalled();
		});
	});
	// #endregion

	// #region resetOnLogout
	describe('resetOnLogout', () => {
		it('clears dedup map and report count, allowing new reports', () => {
			for (let i = 0; i < 5; i++) {
				service.reportHttpError(500, `/api/logout-test-${i}`);
			}
			httpMock.match(ENDPOINT).forEach((r) => r.flush({}));

			// 6th would be blocked
			service.reportHttpError(500, '/api/blocked');
			httpMock.expectNone(ENDPOINT);

			service.resetOnLogout();

			// Now reports work again
			service.reportHttpError(500, '/api/after-logout');
			const reqs = httpMock.match(ENDPOINT);
			expect(reqs.length).toBe(1);
			reqs.forEach((r) => r.flush({}));
		});

		it('clears dedup allowing previously-deduped URLs to report again', () => {
			service.reportHttpError(500, '/api/dup-logout');
			httpMock.match(ENDPOINT).forEach((r) => r.flush({}));

			// Same URL deduped
			service.reportHttpError(500, '/api/dup-logout');
			httpMock.expectNone(ENDPOINT);

			service.resetOnLogout();

			service.reportHttpError(500, '/api/dup-logout');
			const reqs = httpMock.match(ENDPOINT);
			expect(reqs.length).toBe(1);
			reqs.forEach((r) => r.flush({}));
		});
	});
	// #endregion

	// #region SW revalidation failure (via extracted helper)
	describe('SW revalidation failure', () => {
		it('passes buildPayload and savePending to createSwRevalidationListener', () => {
			expect(swBuildPayload).toBeTypeOf('function');
			expect(swSavePending).toBeTypeOf('function');
		});

		it('buildPayload produces correct NETWORK_REVALIDATION_FAILED shape', () => {
			const payload = swBuildPayload?.({ url: '/api/cached-resource' }) as Record<string, unknown>;
			expect(payload['origen']).toBe('NETWORK');
			expect(payload['errorCode']).toBe('NETWORK_REVALIDATION_FAILED');
			expect(payload['severidad']).toBe('WARNING');
		});

		it('una URL de 2000 caracteres produce un payload dentro de los límites del DTO', () => {
			const payload = swBuildPayload?.({ url: `/api/${'a'.repeat(2000)}` }) as Record<string, string>;
			expect(payload['url'].length).toBeLessThanOrEqual(500);
			expect(payload['mensaje'].length).toBeLessThanOrEqual(500);
		});

		it('savePending delegates to saveReportToOutbox', () => {
			const fakePayload = { test: true };
			swSavePending?.(fakePayload);
			expect(saveReportToOutbox).toHaveBeenCalledWith(fakePayload);
		});
	});
	// #endregion
});
// #endregion
