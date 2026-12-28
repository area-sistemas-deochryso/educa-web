// #region Imports
import { HttpErrorResponse, HttpEvent, HttpHandlerFn, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, ReplaySubject, catchError, defaultIfEmpty, filter, finalize, switchMap, take, throwError, timeout } from 'rxjs';

import { logger, parseProblemDetails } from '@core/helpers';
// eslint-disable-next-line layer-enforcement/imports-error -- DEBT: AuthApiService is internal to auth/
import { AuthApiService } from '@core/services/auth/auth-api.service';
import { SlowRequestClassifier } from '@core/services/connectivity';
import { ErrorHandlerService, ErrorReporterService, SKIP_BREADCRUMBS } from '@core/services/error';
import { ForceLogoutSignal } from '@core/services/session';

// * Centralizes HTTP error handling and reporting.

// Refresh lock: prevents multiple concurrent refresh attempts from 401s.
let isRefreshing = false;
// ReplaySubject(1): a 401 that arrives after the refresh finished but before isRefreshing
// is cleared (it stays true until the original retry ends) still receives the outcome.
let refreshResult$ = new ReplaySubject<boolean>(1);

export function resetErrorInterceptorState(): void {
	isRefreshing = false;
	refreshResult$.complete();
	refreshResult$ = new ReplaySubject<boolean>(1);
}

/** URLs that should never trigger a refresh-on-401 (prevents infinite loops). */
const SKIP_REFRESH_URLS = ['/login', '/verificar', '/logout', '/refresh', '/sessions', '/switch-session'];

/** Max time (ms) to wait for a pending refresh before giving up. */
const REFRESH_WAIT_TIMEOUT = 10_000;

type HttpErrorClass = 'offline' | 'timeout' | 'server-unreachable' | 'server-error' | 'client-error';

function classifyError(error: unknown): HttpErrorClass {
	if (!(error instanceof HttpErrorResponse)) {
		// RxJS TimeoutError from timeout interceptor
		if (error instanceof Error && error.name === 'TimeoutError') return 'timeout';
		return 'client-error';
	}
	if (error.status === 0) {
		return navigator.onLine ? 'server-unreachable' : 'offline';
	}
	if (error.status >= 500) return 'server-error';
	return 'client-error';
}

// #endregion
// #region Implementation
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
	const errorHandler = inject(ErrorHandlerService);
	const errorReporter = inject(ErrorReporterService);
	const forceLogout = inject(ForceLogoutSignal);
	const authApi = inject(AuthApiService);
	const requestId = req.headers.get('X-Request-Id') ?? undefined;
	// Capturado ANTES de next(req): refleja el call site real que disparó el
	// request. Capturarlo recién en catchError da el stack interno de RxJS/
	// zone.js del propio pipeline de interceptores, no el código de negocio.
	const initiationStack = new Error().stack;
	const classifier = inject(SlowRequestClassifier);

	// Un fallo SIN respuesta (status 0, con red) solo se reporta si el backend contestaba al sondeo: si no,
	// fue cold-start o reinicio del App Service, esperable y sin un defecto que arreglar. Los 5xx se reportan siempre.
	const reportFailure = (status: number, responseBody: unknown): void => {
		const send = () =>
			errorReporter.reportHttpError(
				status, req.url, req.method, undefined, requestId, initiationStack, req.body, responseBody);
		if (status !== 0) {
			send();
			return;
		}
		void classifier.verdictNow().then((verdict) => {
			if (verdict === 'slow-endpoint') {
				send();
			} else {
				logger.warn(`[ErrorInterceptor] Fallo sin respuesta no reportado (${verdict}):`, req.url);
			}
		});
	};

	return next(req).pipe(
		catchError((error: HttpErrorResponse | Error) => {
			const errorClass = classifyError(error);

			// Timeout from RxJS — not an HttpErrorResponse, handle before any status checks
			if (errorClass === 'timeout') {
				logger.warn('[ErrorInterceptor] Request timeout:', req.url);
				if (!req.headers.has('X-Skip-Error-Toast')) {
					errorHandler.showWarning('Timeout', 'La operación tardó demasiado. Intenta nuevamente.');
				}
				return throwError(() => error);
			}

			// Offline — suppress toasts (offline-indicator banner handles this)
			if (errorClass === 'offline') {
				logger.warn('[ErrorInterceptor] Request failed (offline):', req.url);
				return throwError(() => error);
			}

			// From here on, error is HttpErrorResponse (timeout and offline already handled)
			const httpError = error as HttpErrorResponse;

			// Never process errors from the error reporter itself (prevents infinite loop)
			if (req.url.includes('/api/sistema/errors')) {
				return throwError(() => httpError);
			}

			// Breadcrumbs ingest (Plan 41 F4b): a failed send is silent and never reported,
			// otherwise reporting it would trigger another send. 401 still goes through refresh.
			if (req.context.get(SKIP_BREADCRUMBS) && httpError.status !== 401) {
				return throwError(() => httpError);
			}

			// Skip URLs handled locally (login form, token verification, refresh).
			// BUT still report 500+ errors silently — those are backend bugs, not user errors.
			if (SKIP_REFRESH_URLS.some((url) => req.url.includes(url))) {
				if (httpError.status >= 500 || httpError.status === 0) {
					reportFailure(httpError.status, httpError.error);
				}
				return throwError(() => httpError);
			}

			// 401 — access token expired. Attempt refresh before forcing logout.
			// Must run BEFORE X-Skip-Error-Toast check: silent requests still need token refresh.
			if (httpError.status === 401) {
				return handle401(req, next, authApi, forceLogout);
			}

			// Skip error toast for requests that handle their own errors locally.
			// Still report 500+ silently for trazability.
			if (req.headers.has('X-Skip-Error-Toast')) {
				if (httpError.status >= 500 || httpError.status === 0) {
					reportFailure(httpError.status, httpError.error);
				}
				return throwError(() => httpError);
			}

			// Server unreachable (status 0 but online) — specific message
			if (errorClass === 'server-unreachable') {
				logger.error('[ErrorInterceptor] Server unreachable:', req.url);
				errorHandler.showError('Sin respuesta', 'El servidor no está disponible. Reintenta en unos minutos.');
				reportFailure(0, undefined);
				return throwError(() => httpError);
			}

			logger.error('[ErrorInterceptor] HTTP Error:', httpError.status, req.url);

			const problem = parseProblemDetails(httpError);

			errorHandler.handleHttpError(httpError, {
				url: req.url,
				method: req.method,
				body: req.body,
				requestId,
				traceId: problem.traceId ?? undefined,
				errorCode: problem.errorCode ?? undefined,
				initiationStack,
			});

			// Re-lanzar para que los callers puedan reaccionar si lo necesitan.
			return throwError(() => httpError);
		}),
	);
};

/**
 * Handle 401 by attempting a single token refresh, then retrying the original request.
 * Concurrent 401s queue behind the same refresh attempt — only one refresh runs at a time.
 * Auth is cookie-based so retry doesn't need to modify headers; the browser sends the new cookie.
 */
function handle401(
	req: HttpRequest<unknown>,
	next: HttpHandlerFn,
	authApi: AuthApiService,
	forceLogout: ForceLogoutSignal,
): Observable<HttpEvent<unknown>> {
	if (isRefreshing) {
		// Another request already triggered a refresh — wait for it (with timeout to avoid hanging)
		return refreshResult$.pipe(
			filter((success) => success !== undefined),
			take(1),
			// Subject completed without a value (state reset): treat as failed refresh, never hang/empty.
			defaultIfEmpty(false),
			timeout(REFRESH_WAIT_TIMEOUT),
			switchMap((success): Observable<HttpEvent<unknown>> => {
				if (success) {
					return next(req);
				}
				return throwError(() => new HttpErrorResponse({ status: 401 }));
			}),
			catchError(() => throwError(() => new HttpErrorResponse({ status: 401 }))),
		);
	}

	// First 401 — trigger the refresh
	isRefreshing = true;
	refreshResult$ = new ReplaySubject<boolean>(1);

	return authApi.refresh().pipe(
		switchMap(() => {
			refreshResult$.next(true);
			refreshResult$.complete();
			logger.log('[ErrorInterceptor] 401 recovered via refresh — retrying', req.url);
			return next(req);
		}),
		catchError((refreshError) => {
			refreshResult$.next(false);
			refreshResult$.complete();
			logger.warn('[ErrorInterceptor] 401 + refresh failed — forcing logout', req.url);
			forceLogout.emit();
			return throwError(() => refreshError);
		}),
		finalize(() => {
			isRefreshing = false;
		}),
	);
}
// #endregion
