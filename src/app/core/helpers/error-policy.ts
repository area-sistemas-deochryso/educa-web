import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';

import { ErrorHandlerService } from '@core/services/error';
import { UI_ERROR_CODE_ACTIONS, UI_ERROR_CODES, UI_SUMMARIES } from '@app/shared/constants';
import { logger } from './logs/logger';
import { extractBackendMessage, resolveErrorMessage } from './error.utils';
import { parseProblemDetails } from './problem-details.adapter';

// #region Types

/**
 * Política de resolución de errores.
 * El flujo es siempre el mismo (log → toast → cleanup).
 * La política decide QUÉ mostrar y con qué severidad.
 */
export interface ErrorPolicy {
	/** Resuelve el mensaje que ve el usuario a partir del error y un fallback. */
	resolveMessage(err: unknown, fallback: string): string;

	/** Determina la severidad del toast según el tipo de error. */
	resolveSeverity(err: unknown): 'error' | 'warn';

	/** Determina el summary/título del toast. */
	resolveSummary(err: unknown): string;
}

export interface FacadeErrorHandlerConfig {
	/** Tag para logs (ej: 'CursosFacade'). */
	tag: string;
	/** ErrorHandlerService inyectado en el facade. */
	errorHandler: ErrorHandlerService;
	/** Política custom. Si no se provee, usa la default. */
	policy?: ErrorPolicy;
	/**
	 * Router inyectado en el facade. Si se provee, `handle()` resuelve la misma
	 * `suggestedAction` (BE vía ProblemDetails, INV-PD05, con fallback a
	 * `UI_ERROR_CODE_ACTIONS`) que ya resuelve `ErrorHandlerService.handleHttpError()`
	 * para errores que pasan por el interceptor global.
	 */
	router?: Router;
}

export interface FacadeErrorHandler {
	/**
	 * Maneja un error de facade: log → toast → cleanup.
	 *
	 * @param err - El error original (HttpErrorResponse, Error, unknown)
	 * @param accion - Descripción de la acción que falló (ej: 'cargar cursos')
	 * @param cleanup - Side effect post-error (ej: resetear loading). Opcional.
	 */
	handle(err: unknown, accion: string, cleanup?: () => void): void;

	/**
	 * Notifica un error con título y detalle propios del facade: log → toast → cleanup.
	 * El detalle es el fallback: si el BE manda un `errorCode` catalogado, gana su mensaje
	 * (`resolveErrorMessage`). A diferencia de `handle`, no deriva el texto de la acción.
	 */
	notify(err: unknown, toast: FacadeToast, cleanup?: () => void): void;
}

/** Texto fijo de un toast de error de facade. */
export interface FacadeToast {
	summary: string;
	detail: string;
}

// #endregion

// #region Default policy

/**
 * Política default: intenta extraer errorCode del backend,
 * luego mensaje directo, luego fallback.
 * Severity basada en HTTP status.
 */
export const DEFAULT_ERROR_POLICY: ErrorPolicy = {
	resolveMessage(err: unknown, fallback: string): string {
		if (err instanceof Error && err.name === 'TimeoutError') {
			return 'La operación tardó demasiado. Intente nuevamente.';
		}

		if (err instanceof HttpErrorResponse) {
			// 1. Resolver por errorCode estable del backend
			const errorCode = err.error?.errorCode as string | undefined;
			if (errorCode && UI_ERROR_CODES[errorCode]) {
				return UI_ERROR_CODES[errorCode];
			}

			// 2. Mensaje directo del backend
			const backendMsg = extractBackendMessage(err);
			if (backendMsg) {
				return backendMsg;
			}
		}

		// 3. Fallback del facade
		return fallback;
	},

	resolveSeverity(_err: unknown): 'error' | 'warn' {
		// Default: siempre 'error' para coincidir con el interceptor HTTP.
		// Esto permite que el dedup de ErrorHandlerService suprima el toast duplicado
		// cuando el interceptor y el facade resuelven el mismo errorCode.
		// Políticas especializadas (SILENT_404_POLICY) pueden overridear a 'warn'.
		return 'error';
	},

	resolveSummary(err: unknown): string {
		if (err instanceof Error && err.name === 'TimeoutError') return 'Timeout';
		if (err instanceof HttpErrorResponse) {
			if (err.status === 0) return 'Error de conexión';
			if (err.status === 409) return UI_SUMMARIES.conflict;
		}
		return UI_SUMMARIES.error;
	},
};

// #endregion

// #region Factory

/**
 * Crea un error handler para un facade específico.
 *
 * @example
 * ```typescript
 * // En el facade:
 * private errHandler = facadeErrorHandler({
 *   tag: 'CursosFacade',
 *   errorHandler: this.errorHandler,
 * });
 *
 * // En cada operación:
 * this.api.update(id, data).subscribe({
 *   next: () => { ... },
 *   error: (err) => this.errHandler.handle(err, 'actualizar curso', () => {
 *     this.store.setLoading(false);
 *   }),
 * });
 *
 * // Con política custom (raro, pero posible):
 * private errHandler = facadeErrorHandler({
 *   tag: 'ImportFacade',
 *   errorHandler: this.errorHandler,
 *   policy: SILENT_404_POLICY,
 * });
 * ```
 */
export function facadeErrorHandler(config: FacadeErrorHandlerConfig): FacadeErrorHandler {
	const policy = config.policy ?? DEFAULT_ERROR_POLICY;

	return {
		handle(err: unknown, accion: string, cleanup?: () => void): void {
			const fallback = `No se pudo ${accion}`;
			const message = policy.resolveMessage(err, fallback);
			const severity = policy.resolveSeverity(err);
			const summary = policy.resolveSummary(err);

			logger.error(`${config.tag}: Error al ${accion}`, err);

			// Doble capa (INV-PD05): mismo mecanismo que ErrorHandlerService.handleHttpError().
			// Sin esto, errores manejados localmente por un facade (ej: requests WAL con
			// X-Skip-Error-Toast) pierden el botón de acción navegable que el interceptor
			// global sí adjunta.
			const router = config.router;
			let action: import('@core/services/error').ErrorNotificationAction | undefined;
			if (router && err instanceof HttpErrorResponse) {
				const errorCode = err.error?.errorCode as string | undefined;
				const suggestedAction = parseProblemDetails(err).suggestedAction;
				const actionCfg = suggestedAction ?? (errorCode ? UI_ERROR_CODE_ACTIONS[errorCode] : undefined);
				if (actionCfg) {
					action = { label: actionCfg.label, callback: () => router.navigate([actionCfg.route]) };
				}
			}

			if (severity === 'error') {
				if (action) {
					config.errorHandler.showError(summary, message, undefined, action);
				} else {
					config.errorHandler.showError(summary, message);
				}
			} else {
				if (action) {
					config.errorHandler.showWarning(summary, message, undefined, action);
				} else {
					config.errorHandler.showWarning(summary, message);
				}
			}

			cleanup?.();
		},

		notify(err: unknown, toast: FacadeToast, cleanup?: () => void): void {
			logger.error(`${config.tag}: ${toast.summary}`, err);
			config.errorHandler.showError(toast.summary, resolveErrorMessage(err, toast.detail));
			cleanup?.();
		},
	};
}

// #endregion

// #region Políticas alternativas

/**
 * Política que silencia 404 (útil para deletes donde el recurso ya no existe).
 * Muestra info en vez de error para 404.
 */
export const SILENT_404_POLICY: ErrorPolicy = {
	...DEFAULT_ERROR_POLICY,

	resolveMessage(err: unknown, fallback: string): string {
		if (err instanceof HttpErrorResponse && err.status === 404) {
			return 'El recurso ya fue eliminado o no existe.';
		}
		return DEFAULT_ERROR_POLICY.resolveMessage(err, fallback);
	},

	resolveSeverity(err: unknown): 'error' | 'warn' {
		if (err instanceof HttpErrorResponse && err.status === 404) {
			return 'warn';
		}
		return DEFAULT_ERROR_POLICY.resolveSeverity(err);
	},
};

/**
 * Política que prioriza mensajes estáticos de UI_ADMIN_ERROR_DETAILS
 * sobre mensajes del backend. Útil para facades WAL donde el mensaje
 * viene del frontend, no del error.
 */
export const STATIC_MESSAGE_POLICY: ErrorPolicy = {
	...DEFAULT_ERROR_POLICY,

	resolveMessage(err: unknown, fallback: string): string {
		// Prioriza el fallback (mensaje estático del facade)
		// Solo usa backend si el fallback es genérico
		if (fallback && !fallback.startsWith('No se pudo ')) {
			return fallback;
		}
		return DEFAULT_ERROR_POLICY.resolveMessage(err, fallback);
	},
};

// #endregion
