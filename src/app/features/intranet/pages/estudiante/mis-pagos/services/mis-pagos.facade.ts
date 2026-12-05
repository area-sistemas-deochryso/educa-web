import { DestroyRef, Injectable, inject, signal } from '@angular/core';

import { createLoader, facadeErrorHandler, withRetry } from '@core/helpers';
import { ErrorHandlerService } from '@core/services/error';
import type { MisPagos } from '@data/models';
import { type ErrorHttp, type ErrorVista, errorVista } from '../mis-pagos.logic';
import { MisPagosApiService } from './mis-pagos-api.service';

/**
 * Estado de «Mis pagos» (solo lectura). Se provee a nivel de componente: cada visita pide los datos de nuevo,
 * porque pagos no se cachea (INV-WAL-RES11) y la familia espera ver lo último que registró el colegio.
 * `withRetry` ya excluye 4xx/429; el 403 «ver como» se explica en pantalla, no se reintenta.
 */
@Injectable()
export class MisPagosFacade {
	private readonly api = inject(MisPagosApiService);

	readonly cuenta = signal<MisPagos | null>(null);
	readonly loading = signal(false);
	readonly error = signal<ErrorVista | null>(null);

	private readonly loader = createLoader({
		tag: 'MisPagosFacade',
		destroyRef: inject(DestroyRef),
		errHandler: facadeErrorHandler({ tag: 'MisPagosFacade', errorHandler: inject(ErrorHandlerService) }),
		setLoading: (loading) => this.loading.set(loading),
	});

	cargar(): void {
		this.error.set(null);

		this.loader.run(this.api.estadoCuenta().pipe(withRetry({ tag: 'MisPagosFacade:cargar' })), {
			action: 'cargar mis pagos',
			onData: (cuenta) => this.cuenta.set(cuenta),
			onError: (err) => {
				this.cuenta.set(null);
				this.error.set(errorVista(err as ErrorHttp));
			},
			notify: false,
		});
	}
}
