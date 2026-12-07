import { DestroyRef } from '@angular/core';
import type { Observable, Subscription } from 'rxjs';

import type { FacadeErrorHandler, FacadeToast } from './error-policy';
import { logger } from './logs/logger';

// #region Types

export interface LoaderConfig {
	/** Tag para logs cuando la carga no notifica (ej: 'AdminRendimientoFacade'). */
	tag: string;
	/** Al destruirse, cancela la carga en vuelo: no se escribe en el store. */
	destroyRef: DestroyRef;
	/** Notifica errores (log → toast) cuando `notify` es true. */
	errHandler: FacadeErrorHandler;
	/** Enciende y apaga el loading de esta carga. */
	setLoading: (loading: boolean) => void;
}

export interface LoadOptions<T> {
	/** Acción en infinitivo para el toast y el log (ej: 'cargar cursos'). */
	action: string;
	onData: (data: T) => void;
	/** Efecto en el store al fallar (ej: `setError`). Corre antes de apagar el loading. */
	onError?: (err: unknown) => void;
	/** Muestra toast vía `facadeErrorHandler`. Default: true. `false` lo suprime, también con `toast`. */
	notify?: boolean;
	/**
	 * Toast con título y detalle propios (el detalle es el fallback ante un `errorCode` del BE).
	 * Sin esta opción el toast sale de `action` ("No se pudo {action}").
	 */
	toast?: FacadeToast;
}

export interface Loader {
	/** Lanza la carga. Cancela la anterior en vuelo: gana la última. */
	run<T>(source$: Observable<T>, options: LoadOptions<T>): void;
	/** Cancela la carga en vuelo y apaga el loading. */
	cancel(): void;
}

// #endregion

// #region Factory

/**
 * Una carga independiente (un loading): encender → llamar → datos/error → apagar.
 * Usar un loader por cada carga que no deba cancelar a otra.
 * Retry y degradaciones (`withRetry`, `catchError`) van en el pipe del `source$`.
 */
export function createLoader(config: LoaderConfig): Loader {
	let current: Subscription | null = null;

	const cancel = (): void => {
		current?.unsubscribe();
		current = null;
	};

	config.destroyRef.onDestroy(cancel);

	return {
		run<T>(source$: Observable<T>, options: LoadOptions<T>): void {
			cancel();
			config.setLoading(true);

			current = source$.subscribe({
				next: (data) => options.onData(data),
				complete: () => {
					current = null;
					config.setLoading(false);
				},
				error: (err: unknown) => {
					current = null;
					options.onError?.(err);
					if (options.notify === false) {
						logger.error(`${config.tag}: Error al ${options.action}`, err);
						config.setLoading(false);
						return;
					}
					const stopLoading = (): void => config.setLoading(false);
					if (options.toast) {
						config.errHandler.notify(err, options.toast, stopLoading);
						return;
					}
					config.errHandler.handle(err, options.action, stopLoading);
				},
			});
		},
		cancel(): void {
			if (!current) return;
			cancel();
			config.setLoading(false);
		},
	};
}

// #endregion
