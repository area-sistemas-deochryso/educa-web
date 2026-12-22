import { Injectable, inject, DestroyRef } from '@angular/core';
import { createLoader, resolveErrorMessage, withRetry, facadeErrorHandler } from '@core/helpers';
import { ErrorHandlerService, WalFacadeHelper, WalCrossTabRefetchService } from '@core/services';
import { UI_SUMMARIES, UI_ADMIN_ERROR_DETAILS } from '@shared/constants';
import { environment } from '@config';
import { ProfesorApiService } from '../../services/profesor-api.service';
import { CursoContenidoStore } from './curso-contenido.store';
import { CrearCursoContenidoRequest } from '../../models';

/**
 * Facade for course content lifecycle: load, create, delete content structures.
 *
 * @example
 * const facade = inject(CursoContenidoDataFacade);
 * facade.loadContenidoForHub(120);
 */
@Injectable({ providedIn: 'root' })
export class CursoContenidoDataFacade {
	// #region Dependencias
	private readonly api = inject(ProfesorApiService);
	private readonly store = inject(CursoContenidoStore);
	private readonly errorHandler = inject(ErrorHandlerService);
	private readonly wal = inject(WalFacadeHelper);
	private readonly crossTabRefetch = inject(WalCrossTabRefetchService);
	private readonly destroyRef = inject(DestroyRef);
	private readonly contenidoUrl = `${environment.apiUrl}/api/CursoContenido`;
	private readonly errHandler = facadeErrorHandler({
		tag: 'CursoContenidoDataFacade',
		errorHandler: this.errorHandler,
	});
	private readonly hubLoader = createLoader({
		tag: 'CursoContenidoDataFacade',
		destroyRef: this.destroyRef,
		errHandler: this.errHandler,
		setLoading: (loading) => this.store.setLoading(loading),
	});
	private readonly refreshLoader = createLoader({
		tag: 'CursoContenidoDataFacade',
		destroyRef: this.destroyRef,
		errHandler: this.errHandler,
		setLoading: (loading) => this.store.setLoading(loading),
	});
	// #endregion

	// #region Estado expuesto
	readonly vm = this.store.vm;
	// #endregion

	constructor() {
		// Cubrir todas las mutaciones del subsistema curso-contenido (data + crud hermano).
		const refetch = () => this.refreshContenido();
		for (const resourceType of [
			'cursoContenido',
			'cursoContenidoSemana',
			'cursoContenidoTarea',
			'cursoContenidoArchivo',
			'tareaArchivo',
		]) {
			this.crossTabRefetch.subscribe({
				resourceType,
				refetchItems: refetch,
				destroyRef: this.destroyRef,
			});
		}
	}

	// #region Comandos de carga

	/**
	 * Load the content of a schedule for the course hub. A newer call cancels the in-flight
	 * one (a fast slot switch must not be ignored nor let the older response overwrite the newer one).
	 *
	 * @param horarioId Schedule id.
	 * @param options.salonId SalonId del horario (lo lee CalificacionesFacade desde el store).
	 */
	loadContenidoForHub(horarioId: number, options?: { salonId?: number }): void {
		this.store.setSelectedHorarioId(horarioId);
		if (options?.salonId != null) {
			this.store.setSalonId(options.salonId);
		}
		this.store.setContenido(null);
		this.store.clearError();

		this.hubLoader.run(
			this.api.getContenido(horarioId).pipe(withRetry({ tag: 'CursoContenidoDataFacade:loadContenidoForHub' })),
			{
				action: 'cargar contenido del hub',
				onData: (contenido) => this.store.setContenido(contenido),
				onError: (err) => this.store.setError(resolveErrorMessage(err, UI_ADMIN_ERROR_DETAILS.loadContenido)),
				toast: { summary: UI_SUMMARIES.error, detail: UI_ADMIN_ERROR_DETAILS.loadContenido },
			},
		);
	}

	/** Cancel the in-flight hub load and clear the shared store (leaving the hub). */
	resetForHub(): void {
		this.hubLoader.cancel();
		this.store.reset();
	}

	/** Refresh content using the currently selected horarioId. */
	refreshContenido(): void {
		const horarioId = this.store.selectedHorarioId();
		if (!horarioId) return;
		this.store.clearError();

		this.refreshLoader.run(
			this.api.getContenido(horarioId).pipe(withRetry({ tag: 'CursoContenidoDataFacade:refreshContenido' })),
			{
				action: 'refrescar contenido',
				onData: (contenido) => this.store.setContenido(contenido),
				notify: false,
			},
		);
	}

	// #endregion
	// #region CRUD Contenido

	/**
	 * Create content from the course hub with WAL. The hub drives its own
	 * builder through the `hooks`; the store only receives the committed content.
	 *
	 * @param request Creation payload.
	 * @param hooks.onApplied Optimistic apply (the hub closes its builder).
	 * @param hooks.onRolledBack Rollback (the hub reopens its builder).
	 */
	crearContenidoEnHub(
		request: CrearCursoContenidoRequest,
		hooks?: { onApplied?: () => void; onRolledBack?: () => void },
	): void {
		this.wal.execute({
			operation: 'CREATE',
			resourceType: 'cursoContenido',
			endpoint: this.contenidoUrl,
			method: 'POST',
			payload: request,
			http$: () => this.api.crearContenido(request),
			optimistic: {
				apply: () => {
					this.store.setSaving(false);
					hooks?.onApplied?.();
				},
				rollback: () => hooks?.onRolledBack?.(),
			},
			onCommit: (contenido) => {
				if (this.store.selectedHorarioId() === contenido.horarioId) {
					this.store.setContenido(contenido);
				}
				// Conteo que confirma el servidor (no el pedido): si difiere, el docente lo ve.
				this.errorHandler.showSuccess(
					'Contenido creado',
					`Se crearon ${contenido.numeroSemanas} ${contenido.numeroSemanas === 1 ? 'semana' : 'semanas'}.`,
					8000,
				);
			},
			onError: (err) => this.errHandler.handle(err, 'crear contenido', () => this.store.setSaving(false)),
		});
	}

	/**
	 * Delete content from the course hub with WAL: the hub just shows its empty
	 * state (`contenido = null`) and a rollback restores the previous content.
	 *
	 * @param contenidoId Content id.
	 */
	eliminarContenidoEnHub(contenidoId: number): void {
		const snapshot = this.store.contenido();
		this.wal.execute({
			operation: 'DELETE',
			resourceType: 'cursoContenido',
			resourceId: contenidoId,
			endpoint: `${this.contenidoUrl}/${contenidoId}`,
			method: 'DELETE',
			payload: null,
			http$: () => this.api.eliminarContenido(contenidoId),
			optimistic: {
				apply: () => {
					this.store.setContenido(null);
					this.store.setSaving(false);
				},
				rollback: () => {
					if (snapshot && this.store.selectedHorarioId() === snapshot.horarioId) {
						this.store.setContenido(snapshot);
					}
				},
			},
			onCommit: () => {},
			onError: (err) => this.errHandler.handle(err, 'eliminar contenido', () => this.store.setSaving(false)),
		});
	}

	// #endregion

	// #region Helpers privados
	// #endregion
}
