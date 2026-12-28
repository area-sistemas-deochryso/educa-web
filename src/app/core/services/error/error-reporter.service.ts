import { HttpClient, HttpHeaders } from '@angular/common/http';
import { DestroyRef, Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { fromEvent, debounceTime, firstValueFrom } from 'rxjs';

import { ActivityTrackerService } from './activity-tracker.service';
import { Breadcrumb } from './activity-tracker.models';
import { BreadcrumbTrackerService } from './breadcrumb-tracker.service';
import { ClientMetricsBufferService } from './client-metrics-buffer.service';
import { saveReportToOutbox, readPendingReports, removeReportFromOutbox, updateOutboxMeta } from './error-reporter-outbox.helper';
import {
	type OutboxMeta, classifyFlushError, consumeFlushBudget, isExpired, isRetryableStatus, nextMetaAfterFailure,
} from './error-reporter-outbox-policy.helper';
import { createSwRevalidationListener } from './error-reporter-sw.helper';
import {
	type ErrorOrigen, type SourceLocation,
	classifyHttpOrigin, parseSourceLocation, captureCallSite,
	getBreadcrumbKey, sanitizeUrl, sanitizePayload, detectPlatform, conformPayload,
} from './error-reporter.helpers';
import { type ErrorReportPayload, type BreadcrumbPayload, type ClientEnvironmentSnapshot, BREADCRUMB_LIMITS } from './error-reporter.models';
import { environment } from '@config/environment';
import { logger } from '@core/helpers';

@Injectable({ providedIn: 'root' })
export class ErrorReporterService {
	private readonly http = inject(HttpClient);
	private readonly activityTracker = inject(ActivityTrackerService);
	private readonly breadcrumbTracker = inject(BreadcrumbTrackerService);
	private readonly metricsBuffer = inject(ClientMetricsBufferService);
	private readonly destroyRef = inject(DestroyRef);
	private readonly isBrowser = typeof window !== 'undefined';

	private reportCount = 0;
	private resetTimer: ReturnType<typeof setTimeout> | null = null;
	private static readonly MAX_REPORTS_PER_MINUTE = 5;
	private static readonly ENDPOINT = `${environment.apiUrl}/api/sistema/errors`;
	private readonly recentReports = new Map<string, number>();
	private static readonly DEDUP_WINDOW_MS = 5_000;
	private flushInterval: ReturnType<typeof setInterval> | null = null;

	constructor() {
		if (!this.isBrowser) return;
		this.listenOnline();
		const removeSw = createSwRevalidationListener(
			this.isBrowser,
			(opts) => this.buildPayload({
				origen: 'NETWORK', mensaje: `Red no disponible: ${opts.url}`,
				stackTrace: null, url: opts.url, httpMethod: 'GET', httpStatus: 0,
				errorCode: 'NETWORK_REVALIDATION_FAILED', severidad: 'WARNING',
				correlationId: null, sourceLocation: null, breadcrumbCount: 5,
			}),
			(p) => this.savePending(p),
		);
		this.flushPending();
		this.flushInterval = setInterval(() => this.flushPending(), 30_000);
		this.destroyRef.onDestroy(() => {
			if (this.flushInterval) clearInterval(this.flushInterval);
			removeSw?.();
		});
	}

	reportHttpError(
		status: number, url: string, method?: string, errorCode?: string,
		correlationId?: string, stack?: string, requestBody?: unknown, responseBody?: unknown,
	): void {
		if (!this.isBrowser || !this.canReport()) return;
		if (status === 429) return;
		if (url.includes('/api/sistema/errors')) return;

		const dedupKey = `${status}:${sanitizeUrl(url, this.isBrowser)}`;
		const now = Date.now();
		const lastReportedAt = this.recentReports.get(dedupKey);
		if (lastReportedAt !== undefined && now - lastReportedAt < ErrorReporterService.DEDUP_WINDOW_MS) {
			return;
		}
		this.recentReports.set(dedupKey, now);
		this.cleanRecentReports(now);

		// Plan 41 F4b — buffer de pasos previos hacia el hub (solo 5xx / 4xx inesperado).
		this.breadcrumbTracker.onHttpError(status, url, method, correlationId);

		const origen = classifyHttpOrigin(status, this.isBrowser);
		const breadcrumbKey = getBreadcrumbKey(status);
		const maxBreadcrumbs = BREADCRUMB_LIMITS[breadcrumbKey] ?? BREADCRUMB_LIMITS['default'];
		// `stack` ahora es el call site real capturado al iniciar el request
		// (no un stack de excepción server-side) — es información legítima
		// para NETWORK también: indica desde qué componente/servicio se
		// disparó el request que terminó fallando.
		const sourceLocation = stack ? parseSourceLocation(stack) : null;
		const effectiveStack = stack ?? captureCallSite();

		this.send(this.buildPayload({
			origen,
			mensaje: `HTTP ${status}: ${sanitizeUrl(url, this.isBrowser)}`,
			stackTrace: effectiveStack?.substring(0, 4000) ?? null,
			url: sanitizeUrl(url, this.isBrowser),
			httpMethod: method ?? null, httpStatus: status,
			errorCode: errorCode ?? null,
			severidad: status >= 500 || status === 0 ? 'CRITICAL' : 'ERROR',
			correlationId: correlationId ?? null, sourceLocation,
			requestBody: sanitizePayload(requestBody),
			responseBody: sanitizePayload(responseBody, 1900),
			breadcrumbCount: maxBreadcrumbs,
		}));
	}

	reportSlowRequest(
		method: string, url: string, status: number, durationMs: number, correlationId?: string,
	): void {
		if (!this.isBrowser || !this.canReport()) return;
		const dedupKey = `slow:${sanitizeUrl(url, this.isBrowser)}`;
		const now = Date.now();
		const lastReportedAt = this.recentReports.get(dedupKey);
		if (lastReportedAt !== undefined && now - lastReportedAt < ErrorReporterService.DEDUP_WINDOW_MS) {
			return;
		}
		this.recentReports.set(dedupKey, now);

		this.send(this.buildPayload({
			origen: 'NETWORK',
			mensaje: `Slow request (${Math.round(durationMs)}ms): ${method} ${sanitizeUrl(url, this.isBrowser)}`,
			stackTrace: null, url: sanitizeUrl(url, this.isBrowser),
			httpMethod: method, httpStatus: status,
			errorCode: 'SLOW_REQUEST', severidad: 'WARNING',
			correlationId: correlationId ?? null, sourceLocation: null, breadcrumbCount: 5,
		}));
	}

	reportClientError(message: string, stack?: string, correlationId?: string, errorName?: string): void {
		if (!this.isBrowser || !this.canReport()) return;
		const sourceLocation = stack ? parseSourceLocation(stack) : null;

		// Un error de JS no tiene request asociado: se le genera un id para que el
		// ErrorLog y sus pasos previos queden enlazados en el hub (Plan 41 F4b).
		const effectiveCorrelationId = correlationId ?? crypto.randomUUID();
		this.breadcrumbTracker.onClientError(errorName, effectiveCorrelationId);

		this.send(this.buildPayload({
			origen: 'FRONTEND',
			mensaje: message.substring(0, 500),
			stackTrace: stack?.substring(0, 4000) ?? null,
			url: this.isBrowser ? window.location.pathname : '/',
			httpMethod: null, httpStatus: null, errorCode: null,
			severidad: 'CRITICAL', correlationId: effectiveCorrelationId,
			sourceLocation, breadcrumbCount: BREADCRUMB_LIMITS['js_unhandled'],
		}));
	}

	resetOnLogout(): void {
		this.breadcrumbTracker.reset();
		this.recentReports.clear();
		this.reportCount = 0;
		if (this.resetTimer) {
			clearTimeout(this.resetTimer);
			this.resetTimer = null;
		}
	}

	private canReport(): boolean {
		if (!environment.reportErrors) return false;
		if (this.reportCount >= ErrorReporterService.MAX_REPORTS_PER_MINUTE) return false;
		this.reportCount++;
		if (!this.resetTimer) {
			this.resetTimer = setTimeout(() => {
				this.reportCount = 0;
				this.resetTimer = null;
			}, 60_000);
		}
		return true;
	}

	private cleanRecentReports(now: number): void {
		for (const [key, ts] of this.recentReports) {
			if (now - ts > ErrorReporterService.DEDUP_WINDOW_MS) this.recentReports.delete(key);
		}
		if (this.recentReports.size > 100) this.recentReports.clear();
	}

	private buildPayload(opts: {
		origen: ErrorOrigen; mensaje: string; stackTrace: string | null;
		url: string; httpMethod: string | null; httpStatus: number | null;
		errorCode: string | null; severidad: 'CRITICAL' | 'ERROR' | 'WARNING';
		correlationId: string | null; sourceLocation: SourceLocation | null;
		requestBody?: string | null; responseBody?: string | null; breadcrumbCount: number;
	}): ErrorReportPayload {
		const breadcrumbs = this.activityTracker.getBreadcrumbs(opts.breadcrumbCount);
		return conformPayload({
			correlationId: opts.correlationId, origen: opts.origen,
			mensaje: opts.mensaje.substring(0, 500), stackTrace: opts.stackTrace,
			url: opts.url, httpMethod: opts.httpMethod,
			httpStatus: opts.httpStatus, errorCode: opts.errorCode,
			severidad: opts.severidad,
			plataforma: detectPlatform(this.isBrowser),
			userAgent: this.isBrowser ? navigator.userAgent.substring(0, 500) : 'SSR',
			sourceLocation: opts.sourceLocation
				? JSON.stringify(opts.sourceLocation).substring(0, 500) : null,
			requestBody: opts.requestBody ?? null,
			responseBody: opts.responseBody ?? null,
			breadcrumbs: breadcrumbs.map(this.mapBreadcrumb),
			clientEnvironment: this.serializeClientEnvironment(),
		});
	}

	private serializeClientEnvironment(): string | null {
		if (!this.isBrowser) return null;
		const nav = navigator as Navigator & { connection?: { effectiveType?: string } };
		const metrics = this.metricsBuffer.drain();
		const snapshot: ClientEnvironmentSnapshot = {
			viewport: { width: window.innerWidth, height: window.innerHeight },
			screen: { width: window.screen.width, height: window.screen.height },
			dpr: window.devicePixelRatio,
			connectionType: nav.connection?.effectiveType ?? null,
			capturedAt: new Date().toISOString(),
			metricsBuffer: metrics.length > 0 ? metrics : null,
		};
		return JSON.stringify(snapshot).substring(0, 2000);
	}

	private mapBreadcrumb(b: Breadcrumb): BreadcrumbPayload {
		return {
			tipo: b.tipo, descripcion: b.descripcion.substring(0, 500),
			ruta: b.ruta.substring(0, 200), timestamp: b.timestamp,
			metadata: b.metadata ? JSON.stringify(b.metadata).substring(0, 500) : null,
		};
	}

	private send(payload: ErrorReportPayload): void {
		const headers = new HttpHeaders({ 'X-Skip-Error-Toast': 'true' });
		this.http.post(ErrorReporterService.ENDPOINT, payload, { headers }).subscribe({
			error: (err) => {
				// Solo se encola lo que un reenvío futuro puede lograr (red, 5xx, 408).
				// 429 y el resto de 4xx se perderían igual al reenviar.
				if (isRetryableStatus(err?.status)) this.savePending(payload);
			},
		});
	}

	private listenOnline(): void {
		fromEvent(window, 'online').pipe(
			debounceTime(3000), takeUntilDestroyed(this.destroyRef),
		).subscribe(() => {
			logger.warn('[ErrorReporter] Online detected — flushing outbox');
			this.flushPending();
		});
	}

	private flushing = false;
	private readonly flushTimestamps: number[] = [];

	/**
	 * Reenvío secuencial: espera cada respuesta antes de la siguiente, con presupuesto
	 * propio por minuto. `flushing` se mantiene hasta terminar el ciclo completo.
	 */
	private async flushPending(): Promise<void> {
		if (this.flushing || !this.isBrowser || !navigator.onLine) return;
		this.flushing = true;
		try {
			const pending = await readPendingReports<ErrorReportPayload>();
			if (pending.length === 0) return;
			logger.warn(`[ErrorReporter] Flushing ${pending.length} pending error reports`);
			for (const { key, value, meta } of pending) {
				const now = Date.now();
				if (isExpired(meta, now)) {
					await removeReportFromOutbox(key);
					continue;
				}
				if (meta.nextAttemptAt > now) continue;
				if (!consumeFlushBudget(this.flushTimestamps, now)) break;
				const stopCycle = await this.resendEntry(key, value, meta);
				if (stopCycle) break;
			}
		} finally {
			this.flushing = false;
		}
	}

	/** @returns `true` si el ciclo debe cortarse (429). */
	private async resendEntry(key: number, payload: ErrorReportPayload, meta: OutboxMeta): Promise<boolean> {
		const headers = new HttpHeaders({ 'X-Skip-Error-Toast': 'true' });
		try {
			await firstValueFrom(this.http.post(ErrorReporterService.ENDPOINT, conformPayload(payload), { headers }));
			await removeReportFromOutbox(key);
			return false;
		} catch (err) {
			const verdict = classifyFlushError((err as { status?: number })?.status);
			if (verdict !== 'keep') {
				await removeReportFromOutbox(key);
				return verdict === 'discard-and-stop';
			}
			const next = nextMetaAfterFailure(meta, Date.now());
			if (next) await updateOutboxMeta(key, next);
			else await removeReportFromOutbox(key);
			return false;
		}
	}

	private savePending(payload: ErrorReportPayload): void {
		saveReportToOutbox(payload).then(() => logger.warn('[ErrorReporter] Error report saved to offline outbox'));
	}
}
