// #region Imports
import { Injectable, NgZone, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { environment } from '@config';
// #endregion

// #region Types
/**
 * Por qué una petición tardó o no llegó:
 * - `offline`: el navegador no tiene red. No es un fallo de la app: el indicador de conexión ya lo cubre.
 * - `backend-wake`: hay red, pero el backend tampoco contesta a tiempo (App Service arrancando o reiniciando,
 *   pool de BD frío). Es esperable, no un defecto de ese endpoint.
 * - `slow-endpoint`: el backend responde rápido a otra petición mientras esta seguía colgada: la lentitud es
 *   propia del endpoint y sí merece reportarse.
 */
export type SlowRequestVerdict = 'offline' | 'backend-wake' | 'slow-endpoint';

export interface BackendProbe {
	reachable: boolean;
	durationMs: number;
}

/** Seguimiento de una petición en vuelo: arma el sondeo si cruza el umbral de lentitud. */
export interface SlowRequestWatch {
	/** La petición terminó lenta: devuelve el veredicto (espera el sondeo si sigue en curso). */
	settle(): Promise<SlowRequestVerdict>;
	/** La petición terminó rápida: cancela el sondeo pendiente. */
	dispose(): void;
}
// #endregion

// #region Constants
/** A partir de cuánto una petición se considera lenta (y se lanza el sondeo en paralelo). */
export const SLOW_REQUEST_THRESHOLD_MS = 2_000;

/**
 * Un `SELECT 1` anónimo: despierta el pool de BD igual que el health completo, pero sin el chequeo de
 * `EmailOutbox` de `/api/health` (no se quiere sumar carga a la tabla que ya genera lentitud).
 */
const PROBE_PATH = '/api/sistema/warmup/ping';
/** Por encima del cold-start típico del App Service (8–14 s, xrepo-58): si no contesta, cuenta como no alcanzable. */
const PROBE_TIMEOUT_MS = 8_000;
/**
 * Sondeo en caliente medido el 2026-12-28: 0,45–1,45 s desde el cliente. Un cold-start tarda 8–14 s.
 * 3 s separa ambos casos con margen.
 */
export const BACKEND_WAKE_PROBE_MS = 3_000;
/** Un sondeo en vuelo o reciente se comparte: evita una ráfaga de pings cuando hay muchas peticiones lentas. */
const PROBE_REUSE_MS = 5_000;
// #endregion

// #region Helpers
export function decideVerdict(online: boolean, probe: BackendProbe): SlowRequestVerdict {
	if (!online) return 'offline';
	if (!probe.reachable) return 'backend-wake';
	return probe.durationMs >= BACKEND_WAKE_PROBE_MS ? 'backend-wake' : 'slow-endpoint';
}
// #endregion

// #region Implementation
/**
 * Separa la lentitud real de un endpoint del ruido de red, cold-start y falta de conexión, para que solo
 * la primera llegue al monitor de errores.
 *
 * El sondeo se lanza **mientras la petición sigue colgada** (al cruzar el umbral), no al terminar: al
 * terminar, un cold-start ya pasó y el backend contestaría rápido, con lo que siempre parecería normal.
 */
@Injectable({ providedIn: 'root' })
export class SlowRequestClassifier {
	private platformId = inject(PLATFORM_ID);
	private ngZone = inject(NgZone);

	private inFlight: Promise<BackendProbe> | null = null;
	private last: { at: number; probe: BackendProbe } | null = null;

	private get isBrowser(): boolean {
		return isPlatformBrowser(this.platformId);
	}

	/** Llamar al lanzar la petición. */
	watch(): SlowRequestWatch {
		if (!this.isBrowser) {
			return { settle: () => Promise.resolve('slow-endpoint'), dispose: () => undefined };
		}

		let probe: Promise<BackendProbe> | null = null;
		const timer = this.ngZone.runOutsideAngular(() =>
			setTimeout(() => {
				probe = this.probe();
			}, SLOW_REQUEST_THRESHOLD_MS),
		);

		return {
			settle: async () => {
				clearTimeout(timer);
				probe ??= this.probe();
				return decideVerdict(navigator.onLine, await probe);
			},
			dispose: () => clearTimeout(timer),
		};
	}

	/** Para un fallo sin respuesta (status 0) que ya ocurrió: sondea ahora. */
	async verdictNow(): Promise<SlowRequestVerdict> {
		if (!this.isBrowser) return 'slow-endpoint';
		return decideVerdict(navigator.onLine, await this.probe());
	}

	private probe(): Promise<BackendProbe> {
		if (this.inFlight) return this.inFlight;
		if (this.last && Date.now() - this.last.at < PROBE_REUSE_MS) return Promise.resolve(this.last.probe);

		const startedAt = performance.now();
		const elapsed = () => Math.round(performance.now() - startedAt);

		this.inFlight = this.ngZone.runOutsideAngular(() =>
			// Cualquier respuesta HTTP (aunque sea 5xx) significa que el backend está despierto; solo un fallo
			// de red o el timeout cuenta como no alcanzable. `fetch` crudo: no pasa por los interceptores.
			fetch(`${environment.apiUrl}${PROBE_PATH}`, {
				method: 'GET',
				cache: 'no-store',
				signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
			})
				.then((): BackendProbe => ({ reachable: true, durationMs: elapsed() }))
				.catch((): BackendProbe => ({ reachable: false, durationMs: elapsed() }))
				.then((probe) => {
					this.last = { at: Date.now(), probe };
					this.inFlight = null;
					return probe;
				}),
		);
		return this.inFlight;
	}
}
// #endregion
