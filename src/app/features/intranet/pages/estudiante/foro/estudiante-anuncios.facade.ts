// #region Imports
import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';

import { logger, withRetry } from '@core/helpers';
import { ViewAsContextService } from '@core/services/view-as';
import type { AnuncioDto } from '@data/models';
import { ForoUnreadService } from '@intranet-shared/services';
import { SalonMensajeriaApiService } from '@features/intranet/pages/cross-role/mensajeria/services/mensajeria-api.service';
// #endregion

const MAX_ANUNCIOS = 100;

// #region Implementation
@Injectable()
export class EstudianteAnunciosFacade {
	private readonly api = inject(SalonMensajeriaApiService);
	private readonly viewAs = inject(ViewAsContextService);
	private readonly unread = inject(ForoUnreadService);
	private readonly destroyRef = inject(DestroyRef);

	private readonly _estado = signal<'loading' | 'ready' | 'error'>('loading');
	private readonly _anuncios = signal<AnuncioDto[]>([]);
	readonly estado = this._estado.asReadonly();
	readonly anuncios = this._anuncios.asReadonly();

	readonly noLeidos = this.unread.totalConversaciones;

	cargar(): void {
		this.unread.refresh();
		this._estado.set('loading');
		this.api
			.getAnuncios(MAX_ANUNCIOS)
			.pipe(withRetry({ tag: 'EstudianteAnuncios:load' }), takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (anuncios) => {
					this._anuncios.set(anuncios);
					this._estado.set('ready');
					this.marcarLeidos(anuncios);
				},
				error: (err: { status?: number }) => {
					logger.warn('EstudianteAnuncios: no se pudo cargar', err?.status);
					this._estado.set('error');
				},
			});
	}

	/** Verlos aquí cuenta como leerlos. En «ver como» no se marca nada: el aviso es del estudiante. */
	private marcarLeidos(anuncios: readonly AnuncioDto[]): void {
		if (this.viewAs.activeContext()) return;
		const ids = [...new Set(anuncios.map((a) => a.conversacionId))];
		if (ids.length === 0) return;

		forkJoin(ids.map((id) => this.api.marcarLeido(id)))
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: () => this.unread.refresh(),
				error: (err: { status?: number }) => logger.warn('EstudianteAnuncios: no se pudo marcar como leído', err?.status),
			});
	}
}
// #endregion
