import { Injectable, inject, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, forkJoin } from 'rxjs';
import {
	createLoader,
	facadeErrorHandler,
	logger,
	resolveErrorMessage,
	withRetry,
	downloadBlob,
	type Loader,
} from '@core/helpers';
import { ErrorHandlerService, WalFacadeHelper, WalCrossTabRefetchService } from '@core/services';
import { environment } from '@config';
import { SmartNotificationService } from '@core/services/notifications';
import { UI_ADMIN_ERROR_DETAILS, UI_SUMMARIES } from '@app/shared/constants';
import { UserProfileService } from '@core/services/user';
import { ViewAsContextService } from '@core/services/view-as';
import { CursoContenidoDetalleDto, VistaPromedio, ProfesorSalonConEstudiantes } from '../models';
import { ProfesorApiService } from './profesor-api.service';
import { ProfesorStore } from './profesor.store';

@Injectable({ providedIn: 'root' })
export class ProfesorFacade {
	private readonly api = inject(ProfesorApiService);
	private readonly store = inject(ProfesorStore);
	private readonly userProfile = inject(UserProfileService);
	private readonly viewAsContext = inject(ViewAsContextService);
	private readonly errorHandler = inject(ErrorHandlerService);
	private readonly smartNotif = inject(SmartNotificationService);
	private readonly destroyRef = inject(DestroyRef);
	private readonly wal = inject(WalFacadeHelper);
	private readonly crossTabRefetch = inject(WalCrossTabRefetchService);
	private readonly calificacionUrl = `${environment.apiUrl}/api/Calificacion`;
	private readonly errHandler = facadeErrorHandler({
		tag: 'ProfesorFacade',
		errorHandler: this.errorHandler,
	});
	private readonly dataLoader = this.loaderFor((v) => this.store.setLoading(v));
	private readonly salonDialogLoader = this.loaderFor((v) => this.store.setSalonDialogLoading(v));
	private readonly notasSalonLoader = this.loaderFor((v) => this.store.setNotasSalonLoading(v));

	// #region Estado expuesto
	readonly vm = this.store.vm;
	// #endregion

	constructor() {
		this.crossTabRefetch.subscribe({
			resourceType: 'calificacionSalon',
			refetchItems: () => {
				const salonId = this.store.selectedSalon()?.salonId;
				const cursoId = this.store.notasCursoId();
				if (salonId && cursoId) this.loadNotasSalon(salonId, cursoId);
			},
			destroyRef: this.destroyRef,
		});
	}

	// #region Comandos
	loadData(): void {
		const profesorId = this.getEffectiveProfesorId();
		if (!profesorId) {
			logger.warn('ProfesorFacade: No se encontró entityId del profesor');
			return;
		}

		this.store.clearError();

		const source$ = forkJoin({
			horarios: this.api.getHorarios(profesorId),
			salonTutoria: this.api.getSalonTutoria(profesorId),
			misEstudiantes: this.api.getMisEstudiantes(),
		}).pipe(withRetry({ tag: 'ProfesorFacade:loadData' }));

		this.dataLoader.run(source$, {
			action: 'cargar datos',
			toast: { summary: UI_SUMMARIES.error, detail: UI_ADMIN_ERROR_DETAILS.loadProfesorData },
			onData: ({ horarios, salonTutoria, misEstudiantes }) => {
				this.store.setHorarios(horarios);
				this.store.setSalonTutoria(salonTutoria);
				this.store.setMisEstudiantes(misEstudiantes);
				this.smartNotif.saveHorarioSnapshot(horarios);
			},
			onError: (err) => this.store.setError(resolveErrorMessage(err, UI_ADMIN_ERROR_DETAILS.loadProfesorData)),
		});
	}

	// #endregion
	// #region Dialog commands

	/**
	 * Abre el dialog y carga estudiantes on-demand via estudiantes-salon/{salonId}.
	 * Muestra loading mientras se obtienen los datos reales del salón.
	 */
	openSalonDialog(salon: ProfesorSalonConEstudiantes): void {
		if (this.store.salonDialogLoading()) return;
		this.store.openSalonDialog(salon);

		const source$ = this.api
			.getEstudiantesSalon(salon.salonId)
			.pipe(withRetry({ tag: 'ProfesorFacade:openSalonDialog' }));

		this.salonDialogLoader.run(source$, {
			action: 'cargar estudiantes del salón',
			toast: { summary: UI_SUMMARIES.error, detail: UI_ADMIN_ERROR_DETAILS.loadEstudiantesSalon },
			onData: (result) => {
				if (!result) return;
				this.store.setSelectedSalonEstudiantes({
					...salon,
					cantidadEstudiantes: result.cantidadEstudiantes,
					estudiantes: result.estudiantes,
				});
			},
		});
	}

	closeSalonDialog(): void {
		this.store.closeSalonDialog();
	}

	// #endregion
	// #region Notas salón commands
	loadNotasSalon(salonId: number, cursoId: number): void {
		if (this.store.notasSalonLoading()) return;
		this.store.setNotasSalonError(null);
		this.store.setNotasCursoId(cursoId);

		const source$ = this.api
			.getNotasSalon(salonId, cursoId)
			.pipe(withRetry({ tag: 'ProfesorFacade:loadNotasSalon' }));

		this.notasSalonLoader.run(source$, {
			action: 'cargar notas del salón',
			notify: false,
			onData: (data) => this.store.setNotasSalon(data),
			onError: () => this.store.setNotasSalonError('No se pudieron cargar las notas del salón.'),
		});
	}

	setEsVerano(esVerano: boolean): void {
		this.store.setEsVerano(esVerano);
	}

	setNotasVista(vista: VistaPromedio): void {
		this.store.setNotasVistaActual(vista);
	}

	saveNotaSalon(calificacionId: number, estudianteId: number, nota: number | null): void {
		const salonId = this.store.selectedSalon()?.salonId;
		const cursoId = this.store.notasCursoId();
		if (!salonId || !cursoId) return;

		const previousNota = this.store.getNotaEstudiante(estudianteId, calificacionId);

		this.wal.execute({
			operation: nota === null ? 'DELETE' : 'UPDATE',
			resourceType: 'calificacionSalon',
			// One key per student: the coalescer keeps only the last UPDATE per key, and each
			// payload carries a single student's grade, so a shared key would drop grades.
			resourceId: `${calificacionId}:${estudianteId}`,
			endpoint: nota === null
				? `${this.calificacionUrl}/${calificacionId}/estudiante/${estudianteId}`
				: `${this.calificacionUrl}/${calificacionId}/calificar`,
			method: nota === null ? 'DELETE' : 'POST',
			payload: nota === null ? null : { notas: [{ estudianteId, nota, observacion: null }] },
			http$: () => nota === null
				? this.api.eliminarNotaEstudiante(calificacionId, estudianteId)
				: this.api.calificarLote(calificacionId, { notas: [{ estudianteId, nota, observacion: null }] }),
			optimistic: {
				apply: () => this.store.updateNotaEstudiante(estudianteId, calificacionId, nota),
				rollback: () => this.store.updateNotaEstudiante(estudianteId, calificacionId, previousNota),
			},
			onCommit: () => {},
			onError: (err) => {
				logger.error('ProfesorFacade: Error al guardar/eliminar nota', err);
				this.errorHandler.showError(
					UI_SUMMARIES.error,
					nota === null ? 'No se pudo eliminar la nota' : 'No se pudo guardar la nota',
				);
			},
		});
	}
	// #endregion

	// #region Reads delegados (sub-features sin store propio)
	getContenido(horarioId: number): Observable<CursoContenidoDetalleDto | null> {
		return this.api.getContenido(horarioId);
	}

	getServerTime(): Observable<string | null> {
		return this.api.getServerTime();
	}
	// #endregion

	// #region Helpers privados
	private loaderFor(setLoading: (loading: boolean) => void): Loader {
		return createLoader({
			tag: 'ProfesorFacade',
			destroyRef: this.destroyRef,
			errHandler: this.errHandler,
			setLoading,
		});
	}

	/**
	 * Id de profesor a usar en las llamadas que lo llevan en la URL
	 * (`getHorarios`/`getSalonTutoria`). Si un Administrador tiene activo un
	 * contexto "ver como" (P92 F2) para el rol Profesor, usa el `entityId`
	 * del profesor elegido; si no, la identidad real logueada. Mismo
	 * criterio que `viewAsInterceptor` para decidir cuándo aplica "ver como".
	 */
	private getEffectiveProfesorId(): number | null {
		if (this.viewAsContext.hasContextForRol('Profesor')) {
			return this.viewAsContext.activeContext()?.entityId ?? null;
		}
		return this.userProfile.entityId();
	}
	// #endregion

	// #region Boletas PDF
	descargarBoletaEstudiante(estudianteId: number, salonId: number, nombreEstudiante: string): void {
		this.api
			.descargarBoletaEstudiante(estudianteId, salonId)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (blob) => downloadBlob(blob, `Boleta_${nombreEstudiante}.pdf`),
				error: (err) =>
					this.errorHandler.showError(
						UI_SUMMARIES.error,
						resolveErrorMessage(err, 'No se pudo descargar la boleta'),
					),
			});
	}

	descargarBoletaSalon(salonId: number, salonNombre: string): void {
		this.api
			.descargarBoletaSalon(salonId)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (blob) => downloadBlob(blob, `Boletas_${salonNombre}.pdf`),
				error: (err) =>
					this.errorHandler.showError(
						UI_SUMMARIES.error,
						resolveErrorMessage(err, 'No se pudo descargar las boletas del salón'),
					),
			});
	}
	// #endregion
}
