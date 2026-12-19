/* eslint-disable max-lines -- Razón: facade de calificaciones con CRUD + carga de contenido + evaluaciones + notas. 301 líneas efectivas — 1 sobre el límite por expansión de setters. */
import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';
import { withRetry, createLoader, facadeErrorHandler, detectarNivel } from '@core/helpers';
import { ErrorHandlerService, WalFacadeHelper, WalCrossTabRefetchService } from '@core/services';
import { CalificacionConfigService } from '@intranet-shared/services/calificacion-config';
import { environment } from '@config';
import { ProfesorApiService } from '../../services/profesor-api.service';
import { CursoContenidoStore } from './curso-contenido.store';
import { CalificacionesStore } from './calificaciones.store';
import { buildPeriodoCerradoMessage } from './periodo-cerrado-message';
import {
	CrearCalificacionDto,
	CalificarLoteDto,
	ActualizarCalificacionDto,
	ActualizarNotaDto,
	CrearPeriodoDto,
	CalificacionConNotasDto,
	CalificacionDto,
	CalificarGruposLoteDto,
	CambiarTipoCalificacionDto,
	EvaluacionPrefill,
	ImpactoCambioTipoDto,
	CursoContenidoDetalleDto,
} from '../../models';

@Injectable({ providedIn: 'root' })
export class CalificacionesFacade {
	// #region Dependencias
	private readonly api = inject(ProfesorApiService);
	private readonly store = inject(CalificacionesStore);
	private readonly contenidoStore = inject(CursoContenidoStore);
	private readonly errorHandler = inject(ErrorHandlerService);
	private readonly wal = inject(WalFacadeHelper);
	private readonly crossTabRefetch = inject(WalCrossTabRefetchService);
	private readonly calificacionConfigService = inject(CalificacionConfigService);
	private readonly destroyRef = inject(DestroyRef);
	private readonly calificacionUrl = `${environment.apiUrl}/api/Calificacion`;
	private readonly errHandler = facadeErrorHandler({
		tag: 'CalificacionesFacade',
		errorHandler: this.errorHandler,
	});
	private readonly grupoUrl = `${environment.apiUrl}/api/GrupoContenido`;
	private readonly loader = createLoader({
		tag: 'CalificacionesFacade',
		destroyRef: this.destroyRef,
		errHandler: this.errHandler,
		setLoading: (loading) => this.store.setLoading(loading),
	});
	// #endregion

	constructor() {
		this.crossTabRefetch.subscribe({
			resourceType: 'calificacion',
			refetchItems: () => {
				const id = this.contenidoStore.contenido()?.id;
				if (id != null) this.refreshCalificaciones(id);
			},
			destroyRef: this.destroyRef,
		});
	}

	// #region Estado expuesto
	readonly vm = this.store.vm;
	// #endregion

	// #region Comandos de carga

	setContenidoWithSalon(contenido: CursoContenidoDetalleDto, salonId: number | null): void { this.contenidoStore.setContenido(contenido); this.contenidoStore.setSalonId(salonId); }

	/** Una llamada nueva cancela la anterior (latest-wins): un cambio rápido de curso o franja no pisa datos. */
	loadCalificaciones(contenidoId: number): void {
		// salonId resuelto por el caller y almacenado en contenidoStore
		const salonId = this.contenidoStore.salonId();

		const source$ = forkJoin({
			calificaciones: this.api.getCalificaciones(contenidoId).pipe(
				withRetry({ tag: 'CalificacionesFacade:loadCalificaciones' }),
			),
			periodos: this.api.getPeriodos(contenidoId).pipe(
				withRetry({ tag: 'CalificacionesFacade:loadPeriodos' }),
			),
			...(salonId
				? { salon: this.api.getEstudiantesSalon(salonId) }
				: {}),
		});

		this.loader.run(source$, {
			action: 'cargar calificaciones',
			onData: (result) => {
				this.store.setCalificaciones(result.calificaciones);
				this.store.setPeriodos(result.periodos);
				this.cargarCupoPeso(contenidoId);
				if ('salon' in result && result.salon) {
					this.store.setSalonEstudiantes(result.salon.estudiantes);
					this.store.setSalonContexto({ grado: result.salon.grado, anio: result.salon.anio });
					this.loadCalificacionConfig(result.salon.grado);
				}
			},
		});
	}

	/** Carga para el hub de curso. */
	loadCalificacionesForHub(contenidoId: number): void {
		this.loadCalificaciones(contenidoId);
	}

	/** Cancela la carga en vuelo del hub y limpia el store (salida del hub o cambio de franja). */
	resetForHub(): void {
		this.loader.cancel();
		this.store.reset();
	}

	// #endregion

	// #region CRUD Calificaciones

	/** Create evaluation with WAL → quirurgical add on commit. */
	crearCalificacion(dto: CrearCalificacionDto): void {
		this.store.setSaving(true);

		this.wal.execute<CalificacionConNotasDto>({
			operation: 'CREATE',
			resourceType: 'calificacion',
			endpoint: this.calificacionUrl,
			method: 'POST',
			payload: dto,
			http$: () => this.api.crearCalificacion(dto),
			onCommit: (cal) => {
				this.store.addCalificacion(cal);
				this.syncTareaEnlazada(cal);
				this.store.setSaving(false);
				this.store.closeCalificacionDialog();
				this.refreshEntregasSiHayTarea(cal);
				// El alta no refetchea la lista y el cupo lo calcula el servidor (INV-C04).
				const contenidoId = this.contenidoStore.contenido()?.id;
				if (contenidoId != null) this.cargarCupoPeso(contenidoId);
			},
			onError: (err) => {
				if (this.isPeriodoCerrado(err)) {
					this.errorHandler.showError(
						'Periodo cerrado',
						buildPeriodoCerradoMessage('crear', this.store.salonContexto()),
					);
				} else {
					this.errHandler.handle(err, 'crear evaluación');
				}
				this.store.setSaving(false);
			},
			optimistic: {
				apply: () => {
					// Close dialog immediately for better UX
					this.store.closeCalificacionDialog();
				},
				rollback: () => {
					// Re-open dialog on failure
					this.store.openCalificacionDialog(null);
				},
			},
		});
	}

	/**
	 * Batch-grade students → server-confirmed (INV-C04: promedios recalculados server-side,
	 * optimistic local imposible sin duplicar lógica de ponderación).
	 */
	calificarLote(calificacionId: number, dto: CalificarLoteDto, contenidoId: number): void {
		this.store.setSaving(true);

		this.wal.execute({
			operation: 'UPDATE',
			resourceType: 'calificacion',
			resourceId: calificacionId,
			endpoint: `${this.calificacionUrl}/${calificacionId}/calificar`,
			method: 'POST',
			payload: dto,
			consistencyLevel: 'server-confirmed',
			http$: () => this.api.calificarLote(calificacionId, dto),
			onCommit: () => {
				this.refreshCalificaciones(contenidoId);
				this.store.closeCalificarDialog();
			},
			onError: (err) => {
				this.errHandler.handle(err, 'calificar estudiantes');
				this.store.setSaving(false);
			},
			optimistic: {
				apply: () => {},
				rollback: () => {},
			},
		});
	}

	/**
	 * Batch-grade by groups → server-confirmed (INV-C04: promedios recalculados server-side,
	 * estructura de notas grupales no replicable localmente).
	 */
	calificarGruposLote(calificacionId: number, dto: CalificarGruposLoteDto, contenidoId: number): void {
		this.store.setSaving(true);

		this.wal.execute({
			operation: 'UPDATE',
			resourceType: 'calificacion',
			resourceId: calificacionId,
			endpoint: `${this.grupoUrl}/${calificacionId}/calificar-grupos`,
			method: 'POST',
			payload: dto,
			consistencyLevel: 'server-confirmed',
			http$: () => this.api.calificarGruposLote(calificacionId, dto),
			onCommit: () => {
				this.refreshCalificaciones(contenidoId);
				this.store.closeCalificarDialog();
			},
			onError: (err) => {
				this.errHandler.handle(err, 'calificar grupos');
				this.store.setSaving(false);
			},
			optimistic: {
				apply: () => {},
				rollback: () => {},
			},
		});
	}

	/**
	 * Update individual grade → server-confirmed (INV-C04: promedios por semana/periodo
	 * se recalculan server-side; INV-T04: ventana de 2 meses validada por backend).
	 */
	actualizarNota(notaId: number, dto: ActualizarNotaDto, contenidoId: number): void {
		this.store.setSaving(true);

		this.wal.execute({
			operation: 'UPDATE',
			resourceType: 'calificacion',
			resourceId: notaId,
			endpoint: `${this.calificacionUrl}/nota/${notaId}`,
			method: 'PUT',
			payload: dto,
			consistencyLevel: 'server-confirmed',
			http$: () => this.api.actualizarNota(notaId, dto),
			onCommit: () => {
				this.refreshCalificaciones(contenidoId);
			},
			onError: (err) => {
				this.errHandler.handle(err, 'actualizar nota');
				this.store.setSaving(false);
			},
			optimistic: {
				apply: () => {},
				rollback: () => {},
			},
		});
	}

	/** Delete evaluation with WAL → quirurgical removal. */
	eliminarCalificacion(calificacionId: number): void {
		const snapshot = this.store.calificaciones().find((c) => c.id === calificacionId);
		this.store.setSaving(true);

		this.wal.execute({
			operation: 'DELETE',
			resourceType: 'calificacion',
			resourceId: calificacionId,
			endpoint: `${this.calificacionUrl}/${calificacionId}`,
			method: 'DELETE',
			payload: null,
			http$: () => this.api.eliminarCalificacion(calificacionId),
			onCommit: () => {
				this.store.setSaving(false);
				// El borrado es optimista y no refetchea: el cupo de peso lo calcula el servidor.
				const contenidoId = this.contenidoStore.contenido()?.id;
				if (contenidoId != null) this.cargarCupoPeso(contenidoId);
			},
			onError: (err) => {
				this.errHandler.handle(err,'eliminar evaluación');
				this.store.setSaving(false);
			},
			optimistic: {
				apply: () => {
					this.store.removeCalificacion(calificacionId);
				},
				rollback: () => {
					if (snapshot) this.store.addCalificacion(snapshot);
				},
			},
		});
	}

	/**
	 * Guarda el formulario de evaluación: PUT con los campos editables si se está editando (la modalidad y el
	 * enlace con la tarea no cambian por acá), POST de alta si no. Nunca crea un duplicado al editar.
	 */
	guardarEvaluacion(dto: CrearCalificacionDto): void {
		const editing = this.store.editingCalificacion();
		if (!editing) {
			this.crearCalificacion(dto);
			return;
		}
		const { semanaId, titulo, peso, fechaEvaluacion, tipo } = dto;
		this.actualizarCalificacion(editing.id, { semanaId, titulo, peso, fechaEvaluacion, tipo });
	}

	/**
	 * Edita título, tipo, peso, semana y fecha → server-confirmed: el servidor decide cupo (INV-C04)
	 * y ventana de edición (INV-T04), así que el formulario sigue abierto hasta que confirme.
	 */
	actualizarCalificacion(calificacionId: number, dto: ActualizarCalificacionDto): void {
		this.store.setSaving(true);

		this.wal.execute<CalificacionConNotasDto>({
			operation: 'UPDATE',
			resourceType: 'calificacion',
			resourceId: calificacionId,
			endpoint: `${this.calificacionUrl}/${calificacionId}`,
			method: 'PUT',
			payload: dto,
			consistencyLevel: 'server-confirmed',
			http$: () => this.api.actualizarCalificacion(calificacionId, dto),
			onCommit: (cal) => {
				this.store.replaceCalificacion(cal);
				this.store.setSaving(false);
				this.store.closeCalificacionDialog();
				const contenidoId = this.contenidoStore.contenido()?.id;
				if (contenidoId != null) this.cargarCupoPeso(contenidoId);
			},
			onError: (err) => {
				this.errHandler.handle(err, 'editar evaluación');
				this.store.setSaving(false);
			},
			optimistic: {
				apply: () => {},
				rollback: () => {},
			},
		});
	}

	/**
	 * Change evaluation type (individual ↔ grupal) → server-confirmed.
	 * Reestructura notas internas (individuales ↔ grupos); el shape del resultado
	 * no es predecible localmente sin duplicar la lógica del backend.
	 */
	cambiarTipo(calificacionId: number, dto: CambiarTipoCalificacionDto): void {
		this.store.setSaving(true);

		this.wal.execute<CalificacionConNotasDto>({
			operation: 'UPDATE',
			resourceType: 'calificacion',
			resourceId: calificacionId,
			endpoint: `${this.calificacionUrl}/${calificacionId}/tipo`,
			method: 'PUT',
			payload: dto,
			consistencyLevel: 'server-confirmed',
			http$: () => this.api.cambiarTipoCalificacion(calificacionId, dto),
			onCommit: (cal) => {
				this.store.replaceCalificacion(cal);
				this.syncTareaEnlazada(cal);
				this.store.setSaving(false);
				this.refreshEntregasSiHayTarea(cal);
			},
			onError: (err) => {
				this.errHandler.handle(err, 'cambiar tipo de evaluación');
				this.store.setSaving(false);
			},
			optimistic: {
				apply: () => {},
				rollback: () => {},
			},
		});
	}

	/**
	 * Vista previa del cambio de modalidad (INV-C17): solo lectura, los números los calcula el BE.
	 * `onLoaded` recibe el impacto; un error (p. ej. `EVALUACION_TIPO_SIN_CAMBIO`) lo informa el handler.
	 */
	cargarImpactoCambioTipo(calificacionId: number, esGrupal: boolean, onLoaded: (impacto: ImpactoCambioTipoDto) => void): void {
		this.api
			.getImpactoCambioTipo(calificacionId, esGrupal)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: onLoaded,
				error: (err) => this.errHandler.handle(err, 'calcular el impacto del cambio'),
			});
	}

	/**
	 * Enlaza una evaluación con una tarea del mismo curso (o desenlaza con `null`) → server-confirmed.
	 * La tarea toma la modalidad de la evaluación (INV-C16): el BE devuelve la evaluación ya enlazada.
	 */
	vincularTarea(calificacionId: number, tareaId: number | null): void {
		this.store.setSaving(true);

		this.wal.execute<CalificacionConNotasDto>({
			operation: 'UPDATE',
			resourceType: 'calificacion',
			resourceId: calificacionId,
			endpoint: `${this.calificacionUrl}/${calificacionId}/tarea`,
			method: 'PUT',
			payload: { tareaId },
			consistencyLevel: 'server-confirmed',
			http$: () => this.api.vincularTarea(calificacionId, { tareaId }),
			onCommit: (cal) => {
				this.store.replaceCalificacion(cal);
				this.syncTareaEnlazada(cal);
				this.store.setSaving(false);
			},
			onError: (err) => {
				this.errHandler.handle(err, 'enlazar la evaluación con la tarea');
				this.store.setSaving(false);
			},
			optimistic: {
				apply: () => {},
				rollback: () => {},
			},
		});
	}

	// #endregion

	// #region Periodos

	crearPeriodo(dto: CrearPeriodoDto): void {
		this.store.setSaving(true);

		this.wal.execute({
			operation: 'CREATE',
			resourceType: 'calificacion',
			endpoint: `${this.calificacionUrl}/periodo`,
			method: 'POST',
			payload: dto,
			http$: () => this.api.crearPeriodo(dto),
			onCommit: (periodo) => {
				this.store.addPeriodo(periodo);
				this.store.setSaving(false);
			},
			onError: (err) => {
				this.errHandler.handle(err, 'crear periodo');
				this.store.setSaving(false);
			},
		});
	}

	eliminarPeriodo(periodoId: number): void {
		const snapshot = this.store.periodos().find((p) => p.id === periodoId);
		this.store.setSaving(true);

		this.wal.execute({
			operation: 'DELETE',
			resourceType: 'calificacion',
			resourceId: periodoId,
			endpoint: `${this.calificacionUrl}/periodo/${periodoId}`,
			method: 'DELETE',
			payload: null,
			http$: () => this.api.eliminarPeriodo(periodoId),
			onCommit: () => {
				this.store.setSaving(false);
			},
			onError: (err) => {
				this.errHandler.handle(err,'eliminar periodo');
				this.store.setSaving(false);
			},
			optimistic: {
				apply: () => {
					this.store.removePeriodo(periodoId);
				},
				rollback: () => {
					if (snapshot) this.store.addPeriodo(snapshot);
				},
			},
		});
	}

	// #endregion

	// #region Comandos de UI
	openCalificacionDialog(editing: CalificacionDto | null = null, prefill: EvaluacionPrefill | null = null): void {
		this.store.openCalificacionDialog(editing, prefill);
	}
	closeCalificacionDialog(): void { this.store.closeCalificacionDialog(); }
	closeCalificarDialog(): void { this.store.closeCalificarDialog(); }
	openPeriodosDialog(): void { this.store.openPeriodosDialog(); }
	closePeriodosDialog(): void { this.store.closePeriodosDialog(); }
	resetCalificaciones(): void { this.store.reset(); }

	openCalificarDialog(cal: CalificacionConNotasDto): void {
		this.store.openCalificarDialog(cal);
		if (!cal.esGrupal) return;
		const contenido = this.contenidoStore.contenido();
		if (!contenido) return;
		this.api
			.getGrupos(contenido.id)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (resumen) => this.store.setGruposForCalificar(resumen.grupos),
				error: (err) => {
					// Sin respuesta no se sabe si hay grupos: no se afirma que no los hay.
					this.errHandler.handle(err, 'cargar grupos');
				},
			});
	}
	// #endregion

	// #region Helpers privados

	/** Con tarea enlazada su modalidad sigue a la de la evaluación (INV-C16): se refleja en el contenido ya cargado. */
	private syncTareaEnlazada(cal: CalificacionConNotasDto): void {
		const tareaId = cal.tareaId;
		if (tareaId === null) return;
		// El contenido puede no estar cargado (o no traer la tarea): sin ella no hay nada que reflejar.
		const semana = this.contenidoStore.contenido()?.semanas?.find((s) => s.id === cal.semanaId);
		if (!semana?.tareas?.some((t) => t.id === tareaId)) return;
		this.contenidoStore.updateTareaInSemana(cal.semanaId, tareaId, { esGrupal: cal.esGrupal });
	}

	/**
	 * Resuelve el nivel educativo del salón (a partir del nombre de grado, ej. "1ro Primaria")
	 * y fetchea su ConfiguracionCalificacionListDto (umbral de aprobación real, no el default 11/20).
	 */
	private loadCalificacionConfig(grado: string): void {
		const nivel = detectarNivel(grado);
		if (!nivel) {
			this.store.setCalificacionConfig(null);
			return;
		}

		this.calificacionConfigService
			.getConfig(nivel)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe((config) => this.store.setCalificacionConfig(config));
	}

	/** `EVALUACION_PERIODO_CERRADO`: el mensaje genérico del mapa no sabe nivel/año ni la acción. */
	private isPeriodoCerrado(err: unknown): boolean {
		return err instanceof HttpErrorResponse && err.error?.errorCode === 'EVALUACION_PERIODO_CERRADO';
	}

	/**
	 * Crear y cambiar tipo devuelven `entregas: []` (contrato 858): con tarea enlazada la lista se recarga
	 * para no mostrar a todos como «pendientes» (INV-C18).
	 */
	private refreshEntregasSiHayTarea(cal: CalificacionConNotasDto): void {
		const contenidoId = this.contenidoStore.contenido()?.id;
		if (cal.tareaId != null && contenidoId != null) this.refreshCalificaciones(contenidoId);
	}

	/** Refetch calificaciones after mutation (needed for nested notas). */
	private refreshCalificaciones(contenidoId: number): void {
		this.api
			.getCalificaciones(contenidoId)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (cals) => {
					this.store.setCalificaciones(cals);
					this.store.setSaving(false);
					this.cargarCupoPeso(contenidoId);
				},
				error: () => this.store.setSaving(false),
			});
	}

	/** Peso usado / cupo restante del curso; lo calcula el servidor. Si falla, la tarjeta de peso se oculta. */
	private cargarCupoPeso(contenidoId: number): void {
		this.api
			.getCupoPeso(contenidoId)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (cupo) => this.store.setCupoPeso(cupo),
				error: () => this.store.setCupoPeso(null),
			});
	}

	// #endregion
}
