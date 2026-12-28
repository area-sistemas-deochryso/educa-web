// #region Imports
import {
	HttpErrorResponse,
	HttpInterceptorFn,
	HttpResponse,
} from '@angular/common/http';
import { finalize, tap } from 'rxjs';

import {
	ActivityTrackerService,
	BreadcrumbTrackerService,
	ErrorReporterService,
	SKIP_BREADCRUMBS,
} from '@core/services/error';
import { SLOW_REQUEST_THRESHOLD_MS, SlowRequestClassifier } from '@core/services/connectivity';
import { logger } from '@core/helpers';
import { RequestTraceFacade, SessionCorrelationService } from '@core/services/trace';
import { inject } from '@angular/core';

/**
 * Adds X-Request-Id to ALL requests (prod + dev) for backend correlation, and
 * X-Session-Id (P41 F6c) so the backend can resolve request -> browser session.
 * Always feeds ActivityTracker with API breadcrumbs (prod + dev).
 * Records detailed timing only in dev mode via RequestTraceFacade.
 */
// #endregion
// #region Implementation

function generateRequestId(): string {
	if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
		return crypto.randomUUID();
	}
	return `req_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
}

export const requestTraceInterceptor: HttpInterceptorFn = (req, next) => {
	const trace = inject(RequestTraceFacade);
	const activityTracker = inject(ActivityTrackerService);
	const errorReporter = inject(ErrorReporterService);
	const breadcrumbTracker = inject(BreadcrumbTrackerService);
	const session = inject(SessionCorrelationService);
	const classifier = inject(SlowRequestClassifier);

	// Always send X-Request-Id for backend correlation (prod + dev).
	// Plan 41 F3 — X-Platform identifica el origen del request para el
	// lifecycle persistido en RequestLifecycleLog (hub de correlación).
	const requestId = generateRequestId();
	const tracedReq = req.clone({
		setHeaders: { 'X-Request-Id': requestId, 'X-Platform': 'WEB', 'X-Session-Id': session.id },
	});

	// Skip tracking requestIds for the feedback endpoint itself — when the user
	// submits a manual report we want the LAST correlation id from OTHER requests,
	// not the id of the feedback POST we're about to send.
	const isFeedbackEndpoint = tracedReq.url.includes('/api/sistema/reportes-usuario');
	if (!isFeedbackEndpoint) {
		trace.trackLastRequestId(requestId);
	}

	const startedAtPerf = performance.now();
	// Capturado en el punto de disparo del request, no en finalize(): ahí el
	// stack ya perdió el call site real (quedó el de RxJS/zone.js interno).
	const initiationStack = new Error().stack;

	// Skip breadcrumb tracking for the error reporter itself to avoid loops
	// Same for the breadcrumbs ingest POST (Plan 41 F4b): it must never feed the buffer it sends.
	const isErrorEndpoint =
		tracedReq.url.includes('/api/sistema/errors') || tracedReq.context.get(SKIP_BREADCRUMBS);

	// Si la petición cruza el umbral de lentitud, el watch sondea el backend EN PARALELO (mientras sigue
	// colgada) para saber después si fue lentitud del endpoint, cold-start del App Service o falta de red.
	const watch = isErrorEndpoint ? null : classifier.watch();

	let status: number | null = null;
	let ok = false;
	let errorPayload: unknown;

	return next(tracedReq).pipe(
		tap({
			next: (event) => {
				if (event instanceof HttpResponse) {
					status = event.status;
					ok = true;
				}
			},
			error: (error: unknown) => {
				if (error instanceof HttpErrorResponse) {
					status = error.status;
				}
				ok = false;
				errorPayload = error;
			},
		}),
		finalize(() => {
			const durationMs = Math.round((performance.now() - startedAtPerf) * 100) / 100;

			// Always track API calls for error breadcrumbs (except error endpoint itself)
			if (!isErrorEndpoint && status !== null) {
				activityTracker.trackApiCall(tracedReq.method, tracedReq.url, status, durationMs);
				breadcrumbTracker.trackHttp(tracedReq.method, tracedReq.url, status, requestId);
			}

			const isSlow = durationMs >= SLOW_REQUEST_THRESHOLD_MS;
			// Sin respuesta ni error: el consumidor canceló la petición (switchMap, navegación). No es un fallo.
			const cancelledByClient = !ok && errorPayload === undefined;

			if (!watch || !isSlow || cancelledByClient) {
				watch?.dispose();
			} else if (!ok && status !== null && status > 0) {
				// Lento + falló CON respuesta HTTP (4xx/5xx): el backend contestó, se reporta como antes.
				watch.dispose();
				errorReporter.reportHttpError(
					status, tracedReq.url, tracedReq.method,
					'SLOW_REQUEST_FAILED', requestId, initiationStack,
				);
			} else {
				// Lento y exitoso, o lento sin respuesta (status 0/timeout): solo se reporta si el backend
				// contestaba rápido a otra petición mientras esta seguía colgada (lentitud propia del endpoint).
				// Si no, fue cold-start/reinicio del App Service o falta de red, que ya cubre su propio indicador.
				const report = () =>
					ok
						? errorReporter.reportSlowRequest(
							tracedReq.method, tracedReq.url, status ?? 200, durationMs, requestId,
						)
						: errorReporter.reportHttpError(
							0, tracedReq.url, tracedReq.method,
							'SLOW_REQUEST_FAILED', requestId, initiationStack,
						);
				void watch.settle().then((verdict) => {
					if (verdict === 'slow-endpoint') {
						report();
					} else {
						logger.warn(`[RequestTrace] Petición lenta no reportada (${verdict}): ${tracedReq.method} ${tracedReq.url}`);
					}
				});
			}

			// Detailed recording only in dev mode
			if (trace.isEnabled) {
				const startedAt = new Date(Date.now() - durationMs);
				trace.record({
					id: trace.newRequestId(),
					requestId,
					method: tracedReq.method,
					url: tracedReq.urlWithParams,
					status,
					ok,
					durationMs,
					startedAt,
					endedAt: new Date(),
					error: errorPayload,
				});
			}
		}),
	);
};
// #endregion
