// #region Imports
import { DestroyRef, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { Observable } from 'rxjs';

import { logger, withRetry } from '@core/helpers';
// #endregion

// #region Block
export type EstadoBloque = 'loading' | 'ready' | 'error';

/** Estado propio de cada bloque del Inicio: que uno falle no oculta ni vacía a los demás. */
export class Bloque<T> {
	private readonly _estado = signal<EstadoBloque>('loading');
	private readonly _data = signal<T | null>(null);
	readonly estado = this._estado.asReadonly();
	readonly data = this._data.asReadonly();

	constructor(
		private readonly tag: string,
		private readonly source: () => Observable<T>,
		private readonly destroyRef: DestroyRef,
	) {}

	/** `silencioso`: refresco en segundo plano; no muestra carga y, si falla, conserva lo que ya había. */
	cargar(silencioso = false): void {
		if (!silencioso) this._estado.set('loading');
		this.source()
			.pipe(withRetry({ tag: this.tag }), takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (data) => {
					this._data.set(data);
					this._estado.set('ready');
				},
				error: (err: { status?: number }) => {
					logger.warn(`${this.tag}: no se pudo cargar`, err?.status);
					if (!silencioso) this._estado.set('error');
				},
			});
	}
}
// #endregion
