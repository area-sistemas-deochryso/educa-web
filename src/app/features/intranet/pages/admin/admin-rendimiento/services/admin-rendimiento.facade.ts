import { Injectable, inject, DestroyRef } from '@angular/core';

import { createLoader, facadeErrorHandler, withRetry } from '@core/helpers';
import { ErrorHandlerService } from '@core/services/error';
import { AdminRendimientoApiService } from './admin-rendimiento-api.service';
import { AdminRendimientoStore } from './admin-rendimiento.store';

@Injectable({ providedIn: 'root' })
export class AdminRendimientoFacade {
	private readonly api = inject(AdminRendimientoApiService);
	private readonly store = inject(AdminRendimientoStore);
	private readonly loader = createLoader({
		tag: 'AdminRendimientoFacade',
		destroyRef: inject(DestroyRef),
		errHandler: facadeErrorHandler({ tag: 'AdminRendimientoFacade', errorHandler: inject(ErrorHandlerService) }),
		setLoading: (loading) => this.store.setLoading(loading),
	});

	// #region Estado expuesto
	readonly vm = this.store.vm;
	// #endregion

	// #region Comandos
	loadRendimiento(): void {
		this.store.setError(null);

		this.loader.run(this.api.getInstitucional().pipe(withRetry({ tag: 'AdminRendimientoFacade:loadRendimiento' })), {
			action: 'cargar rendimiento institucional',
			onData: (cursos) => this.store.setCursos(cursos),
			onError: () => this.store.setError('No se pudo cargar el rendimiento institucional'),
			notify: false,
		});
	}

	refresh(): void {
		this.loadRendimiento();
	}
	// #endregion
}
