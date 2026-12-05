import { Injectable, inject, DestroyRef } from '@angular/core';
import { catchError, forkJoin, of } from 'rxjs';
import { createLoader, facadeErrorHandler, logger, withRetry } from '@core/helpers';
import { ErrorHandlerService } from '@core/services/error';
import { EstudianteApiService } from '../../services/estudiante-api.service';
import { EstudianteRendimientoApiService } from './estudiante-rendimiento-api.service';
import { EstudianteRendimientoStore } from './estudiante-rendimiento.store';

@Injectable({ providedIn: 'root' })
export class EstudianteRendimientoFacade {
	private readonly api = inject(EstudianteRendimientoApiService);
	private readonly notasApi = inject(EstudianteApiService);
	private readonly store = inject(EstudianteRendimientoStore);
	private readonly loader = createLoader({
		tag: 'EstudianteRendimientoFacade',
		destroyRef: inject(DestroyRef),
		errHandler: facadeErrorHandler({ tag: 'EstudianteRendimientoFacade', errorHandler: inject(ErrorHandlerService) }),
		setLoading: (loading) => this.store.setLoading(loading),
	});

	// #region Estado expuesto
	readonly vm = this.store.vm;
	// #endregion

	// #region Comandos
	loadRendimiento(): void {
		this.store.setError(null);

		// La escala (INV-U06) solo llega en `mis-notas`: si falla, el eje cae a lo numérico sin romper la página.
		const source$ = forkJoin({
			rendimiento: this.api.getMiRendimiento().pipe(withRetry({ tag: 'EstudianteRendimientoFacade:loadRendimiento' })),
			notas: this.notasApi.getMisNotas().pipe(
				withRetry({ tag: 'EstudianteRendimientoFacade:loadEscalas' }),
				catchError((err) => {
					logger.warn('EstudianteRendimientoFacade: sin escala, eje numérico', err);
					return of([]);
				}),
			),
		});

		this.loader.run(source$, {
			action: 'cargar rendimiento',
			onData: ({ rendimiento: dto, notas }) => {
				this.store.setEscalas(Object.fromEntries(notas.map((n) => [n.cursoContenidoId, n.escalaCalificacion ?? null])));
				this.store.setCursos(dto.cursos);
			},
			onError: () => this.store.setError('No se pudo cargar tu rendimiento académico'),
			notify: false,
		});
	}
	// #endregion
}
