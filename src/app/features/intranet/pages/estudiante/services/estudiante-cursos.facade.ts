/* eslint-disable max-lines -- Razón: el camino de carga del hub de curso (P105 F1b) se suma a la facade compartida con el modal; separarlo en otra facade duplicaría el store y el snapshot de notificaciones. Se absorbe al retirar el modal (F6). */
import { Injectable, inject, DestroyRef } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { environment } from '@config/environment';
import {
	createLoader,
	facadeErrorHandler,
	logger,
	parseProblemDetails,
	resolveErrorMessage,
	withRetry,
	type Loader,
} from '@core/helpers';
import { ErrorHandlerService, WalFacadeHelper } from '@core/services';
import { UI_SUMMARIES, UI_ESTUDIANTE_ERROR_DETAILS, UI_ATTACHMENT_MESSAGES } from '@shared/constants';
import { SmartNotificationService, ActividadSnapshot } from '@core/services/notifications';
import { EstudianteApiService } from './estudiante-api.service';
import { EstudianteCursosStore } from './estudiante-cursos.store';
import { CursoContenidoDetalleDto, RegistrarEstudianteArchivoRequest, RegistrarEstudianteTareaArchivoRequest } from '../models';

const ESTUDIANTE_CURSO_URL = `${environment.apiUrl}/api/EstudianteCurso`;

// WAL cross-tab refetch: NO aplica por ahora. Archivos cargan lazy por semana —
// patrón ya bajo demanda. Si en el futuro se quiere consistency cross-tab para
// archivos sube/borrados desde otro tab, evaluar suscripción a `CursoContenidoArchivo`
// + `TareaArchivo` con refetch granular. Ver brief 091 §E.
@Injectable({ providedIn: 'root' })
export class EstudianteCursosFacade {
	// #region Dependencias
	private readonly api = inject(EstudianteApiService);
	private readonly store = inject(EstudianteCursosStore);
	private readonly errorHandler = inject(ErrorHandlerService);
	private readonly smartNotif = inject(SmartNotificationService);
	private readonly wal = inject(WalFacadeHelper);
	private readonly destroyRef = inject(DestroyRef);
	private readonly errHandler = facadeErrorHandler({
		tag: 'EstudianteCursosFacade',
		errorHandler: this.errorHandler,
	});
	private readonly horariosLoader = this.loaderFor((v) => this.store.setLoading(v));
	private readonly hubContentLoader = this.loaderFor((v) => this.store.setContentLoading(v));
	private readonly refreshContentLoader = this.loaderFor((v) => this.store.setContentLoading(v));
	private readonly notasLoader = this.loaderFor((v) => this.store.setMisNotasLoading(v));
	private readonly asistenciaLoader = this.loaderFor((v) => this.store.setMiAsistenciaLoading(v));
	private readonly refreshAsistenciaLoader = this.loaderFor((v) => this.store.setMiAsistenciaLoading(v));
	private readonly hubAsistenciaLoader = this.loaderFor((v) => this.store.setMiAsistenciaLoading(v));
	private asistenciaHorarioId: number | null = null;
	// #endregion

	// #region Estado expuesto
	readonly vm = this.store.vm;
	// #endregion

	// #region Comandos de carga

	loadHorarios(): void {
		this.store.setError(null);

		const source$ = this.api.getMisHorariosActuales().pipe(withRetry({ tag: 'EstudianteCursosFacade:loadHorarios' }));

		this.horariosLoader.run(source$, {
			action: 'cargar horarios',
			toast: { summary: UI_SUMMARIES.error, detail: UI_ESTUDIANTE_ERROR_DETAILS.loadCursos },
			onData: (horarios) => this.store.setHorarios(horarios),
			onError: (err) => this.store.setError(resolveErrorMessage(err, UI_ESTUDIANTE_ERROR_DETAILS.loadCursos)),
		});
	}

	/**
	 * Carga el contenido de una franja para el hub de curso: no abre el modal y una
	 * carga nueva cancela la anterior (un cambio rápido de franja no se ignora ni
	 * deja que la respuesta vieja pise a la nueva).
	 */
	loadContenidoForHub(horarioId: number): void {
		this.notasLoader.cancel();
		this.store.clearMisNotas();
		this.store.clearLoadedCaches();
		this.store.setContenido(null);

		const source$ = this.api
			.getContenido(horarioId)
			.pipe(withRetry({ tag: 'EstudianteCursosFacade:loadContenidoForHub' }));

		this.hubContentLoader.run(source$, {
			action: 'cargar contenido del hub',
			toast: { summary: UI_SUMMARIES.error, detail: UI_ESTUDIANTE_ERROR_DETAILS.loadContenido },
			onData: (contenido) => {
				this.store.setContenido(contenido);
				if (contenido) this.saveTareaSnapshots(contenido);
			},
		});
	}

	/** Cancela la carga en curso y limpia contenido y cachés al salir del hub. */
	resetForHub(): void {
		this.hubContentLoader.cancel();
		this.notasLoader.cancel();
		this.hubAsistenciaLoader.cancel();
		this.asistenciaHorarioId = null;
		this.store.resetContenido();
		this.store.setContentLoading(false);
	}

	/** Lectura pura del contenido de una franja (sonda del hub de curso, sin tocar el store). */
	/** Lectura pura de los grupos de una franja (tarjeta «Mi grupo» del hub; sin tocar el store). */
	getGruposHorario = (horarioId: number): ReturnType<EstudianteApiService['getGruposHorario']> => this.api.getGruposHorario(horarioId);

	getContenido = (horarioId: number): import('rxjs').Observable<CursoContenidoDetalleDto | null> => this.api.getContenido(horarioId);

	/**
	 * Lazy-load student's own files for a week (only once).
	 */
	loadMisArchivos(semanaId: number): void {
		const loaded = this.store.loadedSemanas();
		if (loaded.includes(semanaId)) return;

		this.api
			.getMisArchivos(semanaId)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (archivos) => this.store.setMisArchivos(semanaId, archivos),
				error: () => this.store.setMisArchivos(semanaId, []),
			});
	}

	loadMisNotasCurso(): void {
		const contenido = this.store.contenido();
		if (!contenido) return;
		if (this.store.misNotasLoading()) return;

		this.notasLoader.run(this.api.getMisNotasCurso(contenido.id), {
			action: 'cargar notas del curso',
			notify: false,
			onData: (notas) => this.store.setMisNotasCurso(notas),
			onError: () => this.store.setMisNotasFallo(),
		});
	}

	/**
	 * Load attendance summary for the current course.
	 */
	loadMiAsistencia(): void {
		const contenido = this.store.contenido();
		if (!contenido) return;
		if (this.store.miAsistenciaLoading()) return;

		this.asistenciaLoader.run(this.api.getMiAsistencia(contenido.horarioId), {
			action: 'cargar asistencia',
			notify: false,
			onData: (resumen) => this.store.setMiAsistencia(resumen),
			onError: () => this.store.setMiAsistencia(null),
		});
	}

	/**
	 * Carga la asistencia de una franja para la pestaña del hub. Depende del `horarioId`
	 * (no del contenido: una franja sin contenido igual tiene asistencia), no repite si ya
	 * está cargada o en vuelo para esa franja y una franja distinta cancela la carga anterior.
	 */
	loadMiAsistenciaForHub(horarioId: number): void {
		if (this.store.miAsistencia()?.horarioId === horarioId || this.asistenciaHorarioId === horarioId) return;
		this.fetchMiAsistenciaForHub(horarioId);
	}

	/** Vuelve a pedir la asistencia de la franja (ignora lo ya cargado). */
	refreshMiAsistenciaForHub(horarioId: number): void {
		this.fetchMiAsistenciaForHub(horarioId);
	}

	private fetchMiAsistenciaForHub(horarioId: number): void {
		this.asistenciaHorarioId = horarioId;
		if (this.store.miAsistencia()?.horarioId !== horarioId) this.store.setMiAsistencia(null);

		const source$ = this.api
			.getMiAsistencia(horarioId)
			.pipe(withRetry({ tag: 'EstudianteCursosFacade:loadMiAsistenciaForHub' }));

		this.hubAsistenciaLoader.run(source$, {
			action: 'cargar asistencia del hub',
			notify: false,
			onData: (resumen) => {
				this.store.setMiAsistencia(resumen);
				this.asistenciaHorarioId = null;
			},
			onError: () => {
				this.store.setMiAsistenciaFallo();
				this.asistenciaHorarioId = null;
			},
		});
	}

	/** Refresh content tab: clear caches and re-fetch contenido + files. */
	refreshContenido(): void {
		const contenido = this.store.contenido();
		if (!contenido) return;
		this.store.clearLoadedCaches();

		const source$ = this.api
			.getContenido(contenido.horarioId)
			.pipe(withRetry({ tag: 'EstudianteCursosFacade:refreshContenido' }));

		this.refreshContentLoader.run(source$, {
			action: 'refrescar contenido',
			notify: false,
			// Caches cleared above; files reload lazily via accordion
			onData: (data) => this.store.setContenido(data),
		});
	}

	/** Refresh notas for the current course (bypasses loaded flag). */
	refreshMisNotasCurso(): void {
		this.loadMisNotasCurso();
	}

	/** Refresh attendance for the current course (bypasses loaded flag). */
	refreshMiAsistencia(): void {
		const contenido = this.store.contenido();
		if (!contenido) return;
		this.refreshAsistenciaLoader.run(this.api.getMiAsistencia(contenido.horarioId), {
			action: 'refrescar asistencia',
			notify: false,
			onData: (resumen) => this.store.setMiAsistencia(resumen),
		});
	}

	// #endregion
	// #region Student file commands

	/**
	 * Upload file to blob storage then register metadata.
	 */
	uploadArchivo(semanaId: number, file: File): void {
		this.uploadAndRegister(
			file,
			(blob) => this.api.registrarArchivo(semanaId, this.buildArchivoRequest(file, blob.url)),
			(archivo) => this.store.addMiArchivo(semanaId, archivo),
		);
	}

	private buildArchivoRequest(file: File, url: string): RegistrarEstudianteArchivoRequest {
		return { nombreArchivo: file.name, urlArchivo: url, tipoArchivo: file.type || null, tamanoBytes: file.size };
	}

	private uploadAndRegister<T>(
		file: File,
		register: (blob: { url: string }) => import('rxjs').Observable<T>,
		onRegistered: (result: T) => void,
		onRegisterError?: (err: HttpErrorResponse) => boolean,
	): void {
		this.store.setSaving(true);
		this.api.uploadFile(file).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
			next: (blob) => {
				register(blob).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
					next: (result) => { onRegistered(result); this.store.setSaving(false); },
					error: (err: HttpErrorResponse) => {
						logger.error('EstudianteCursosFacade: Error al registrar', err);
						const handled = onRegisterError?.(err) ?? false;
						if (!handled) {
							this.errorHandler.showError(
								UI_SUMMARIES.error,
								resolveErrorMessage(err, UI_ATTACHMENT_MESSAGES.registerFailed),
							);
						}
						this.store.setSaving(false);
					},
				});
			},
			error: (err) => {
				logger.error('EstudianteCursosFacade: Error al subir archivo', err);
				this.errorHandler.showError(
					UI_SUMMARIES.error,
					resolveErrorMessage(err, UI_ATTACHMENT_MESSAGES.uploadFailed),
				);
				this.store.setSaving(false);
			},
		});
	}

	/**
	 * Delete student's own file with optimistic removal + deterministic rollback.
	 */
	eliminarArchivo(semanaId: number, archivoId: number): void {
		const snapshot = (this.store.vm().misArchivos[semanaId] ?? []).find(
			(a) => a.id === archivoId,
		);
		if (!snapshot) return;

		this.wal.execute({
			operation: 'DELETE',
			resourceType: 'EstudianteArchivo',
			resourceId: archivoId,
			endpoint: `${ESTUDIANTE_CURSO_URL}/archivo/${archivoId}`,
			method: 'DELETE',
			payload: null,
			http$: () => this.api.eliminarArchivo(archivoId),
			optimistic: {
				apply: () => this.store.removeMiArchivo(semanaId, archivoId),
				rollback: () => this.store.addMiArchivo(semanaId, snapshot),
			},
			onCommit: () => {},
			onError: (err) => {
				logger.error('EstudianteCursosFacade: Error al eliminar archivo', err);
				this.errorHandler.showError(UI_SUMMARIES.error, UI_ATTACHMENT_MESSAGES.deleteFailed);
			},
		});
	}

	/**
	 * Publica o pasa a borrador un archivo propio de la semana. Optimista; revierte si el BE falla.
	 * Un borrador solo lo ve su autor.
	 */
	cambiarPublicacionArchivo(semanaId: number, archivoId: number, publicado: boolean): void {
		const anterior = (this.store.vm().misArchivos[semanaId] ?? []).find((a) => a.id === archivoId)?.publicado;
		if (anterior === undefined) return;
		const request = { publicado };

		this.wal.execute({
			operation: 'UPDATE',
			resourceType: 'EstudianteArchivo',
			resourceId: archivoId,
			endpoint: `${ESTUDIANTE_CURSO_URL}/archivo/${archivoId}/publicacion`,
			method: 'PATCH',
			payload: request,
			http$: () => this.api.cambiarPublicacionArchivo(archivoId, request),
			optimistic: {
				apply: () => this.store.updateMiArchivo(semanaId, archivoId, { publicado }),
				rollback: () => this.store.updateMiArchivo(semanaId, archivoId, { publicado: anterior }),
			},
			onCommit: (archivo) => this.store.updateMiArchivo(semanaId, archivoId, { publicado: archivo.publicado }),
			onError: (err) => {
				logger.error('EstudianteCursosFacade: Error al cambiar la publicación del archivo', err);
				this.errorHandler.showError(UI_SUMMARIES.error, UI_ATTACHMENT_MESSAGES.publishFailed);
			},
		});
	}

	/** Archivos publicados de otros miembros de mi grupo en la semana (una vez por semana). */
	loadArchivosGrupoSemana(semanaId: number): void {
		if (this.store.archivosGrupoSemana()[semanaId]) return;

		this.api
			.getArchivosGrupoSemana(semanaId)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (archivos) => this.store.setArchivosGrupoSemana(semanaId, archivos),
				error: () => this.store.setArchivosGrupoSemana(semanaId, []),
			});
	}

	// #endregion
	// #region Student task file commands

	/**
	 * Lazy-load student's own task files (only once).
	 */
	loadMisTareaArchivos(tareaId: number): void {
		const loaded = this.store.loadedTareas();
		if (loaded.includes(tareaId)) return;

		this.api
			.getMisTareaArchivos(tareaId)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (archivos) => this.store.setMisTareaArchivos(tareaId, archivos),
				error: () => this.store.setMisTareaArchivosFallo(tareaId),
			});
	}

	/**
	 * Upload file to blob storage then register task file metadata.
	 */
	uploadTareaArchivo(tareaId: number, file: File): void {
		this.uploadAndRegister(
			file,
			(blob) => this.api.registrarTareaArchivo(tareaId, this.buildTareaRequest(file, blob.url)),
			(archivo) => this.store.addMiTareaArchivo(tareaId, archivo),
			(err) => this.handleTareaRegisterError(err),
		);
	}

	/**
	 * INV-T04 (brief 412 Paso 2): el periodo del salón puede cerrarse entre que el
	 * estudiante abre el diálogo y sube el archivo — el BE es la fuente de verdad.
	 * Devuelve true si mostró feedback específico (el llamador no debe mostrar el genérico).
	 */
	private handleTareaRegisterError(err: HttpErrorResponse): boolean {
		const problem = parseProblemDetails(err);
		if (problem.errorCode === 'TAREA_PERIODO_CERRADO') {
			this.errorHandler.showError(UI_SUMMARIES.error, problem.detail ?? UI_ATTACHMENT_MESSAGES.periodoCerrado);
			return true;
		}
		return false;
	}

	private buildTareaRequest(file: File, url: string): RegistrarEstudianteTareaArchivoRequest {
		return { nombreArchivo: file.name, urlArchivo: url, tipoArchivo: file.type || null, tamanoBytes: file.size };
	}

	/**
	 * Delete student's own task file with optimistic removal + deterministic rollback.
	 */
	eliminarTareaArchivo(tareaId: number, archivoId: number): void {
		const snapshot = (this.store.vm().misTareaArchivos[tareaId] ?? []).find(
			(a) => a.id === archivoId,
		);
		if (!snapshot) return;

		this.wal.execute({
			operation: 'DELETE',
			resourceType: 'EstudianteTareaArchivo',
			resourceId: archivoId,
			endpoint: `${ESTUDIANTE_CURSO_URL}/tarea-archivo/${archivoId}`,
			method: 'DELETE',
			payload: null,
			http$: () => this.api.eliminarTareaArchivo(archivoId),
			optimistic: {
				apply: () => this.store.removeMiTareaArchivo(tareaId, archivoId),
				rollback: () => this.store.addMiTareaArchivo(tareaId, snapshot),
			},
			onCommit: () => {},
			onError: (err) => {
				logger.error('EstudianteCursosFacade: Error al eliminar archivo de tarea', err);
				this.errorHandler.showError(UI_SUMMARIES.error, UI_ATTACHMENT_MESSAGES.deleteFailed);
			},
		});
	}

	/**
	 * Publica o pasa a borrador una entrega propia de la tarea. Optimista; revierte si el BE falla.
	 * Publicada la ve el profesor y, si la actividad es grupal, mi grupo.
	 */
	cambiarPublicacionTareaArchivo(tareaId: number, archivoId: number, publicado: boolean): void {
		const anterior = (this.store.vm().misTareaArchivos[tareaId] ?? []).find((a) => a.id === archivoId)?.publicado;
		if (anterior === undefined) return;
		const request = { publicado };

		this.wal.execute({
			operation: 'UPDATE',
			resourceType: 'EstudianteTareaArchivo',
			resourceId: archivoId,
			endpoint: `${ESTUDIANTE_CURSO_URL}/tarea-archivo/${archivoId}/publicacion`,
			method: 'PATCH',
			payload: request,
			http$: () => this.api.cambiarPublicacionTareaArchivo(archivoId, request),
			optimistic: {
				apply: () => this.store.updateMiTareaArchivo(tareaId, archivoId, { publicado }),
				rollback: () => this.store.updateMiTareaArchivo(tareaId, archivoId, { publicado: anterior }),
			},
			onCommit: (archivo) => this.store.updateMiTareaArchivo(tareaId, archivoId, { publicado: archivo.publicado }),
			onError: (err) => {
				logger.error('EstudianteCursosFacade: Error al cambiar la publicación del archivo de tarea', err);
				this.errorHandler.showError(UI_SUMMARIES.error, UI_ATTACHMENT_MESSAGES.publishFailed);
			},
		});
	}

	/** Entregas publicadas de otros miembros de mi grupo en la tarea (una vez por tarea). El BE devuelve vacío si no es grupal. */
	loadArchivosGrupoTarea(tareaId: number): void {
		if (this.store.archivosGrupoTarea()[tareaId]) return;

		this.api
			.getArchivosGrupoTarea(tareaId)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (archivos) => this.store.setArchivosGrupoTarea(tareaId, archivos),
				error: () => this.store.setArchivosGrupoTarea(tareaId, []),
			});
	}

	// #endregion
	// #region Dialog commands

	openArchivosSummaryDialog(): void { this.store.openArchivosSummaryDialog(); }
	closeArchivosSummaryDialog(): void { this.store.closeArchivosSummaryDialog(); }
	openTareasSummaryDialog(): void { this.store.openTareasSummaryDialog(); }
	closeTareasSummaryDialog(): void { this.store.closeTareasSummaryDialog(); }

	// #endregion

	// #region Helpers privados
	private loaderFor(setLoading: (loading: boolean) => void): Loader {
		return createLoader({
			tag: 'EstudianteCursosFacade',
			destroyRef: this.destroyRef,
			errHandler: this.errHandler,
			setLoading,
		});
	}
	// #endregion

	// #region Smart notifications
	private saveTareaSnapshots(contenido: import('../models').CursoContenidoDetalleDto): void {
		// Extract tareas with fechaLimite as actividades
		const horarios = this.store.horarios();
		const horario = horarios.find((h) => h.id === contenido.horarioId);
		const cursoNombre = horario?.cursoNombre ?? 'Curso';

		const snapshots: ActividadSnapshot[] = contenido.semanas
			.flatMap((s) => s.tareas)
			.filter((t): t is typeof t & { fechaLimite: NonNullable<typeof t.fechaLimite> } => !!t.fechaLimite)
			.map((t) => ({
				cursoNombre,
				titulo: t.titulo,
				tipo: 'Tarea',
				fecha: t.fechaLimite,
			}));

		if (snapshots.length > 0) {
			this.smartNotif.saveActividadSnapshot(snapshots);
		}
	}
	// #endregion
}
