/* eslint-disable max-lines -- Razón: facade multi-responsabilidad (data + CRUD + UI) para salones admin con cierre de periodo y aprobación. Candidato a split en *-data/*-crud/*-ui facades. */
/* eslint-disable wal/no-direct-mutation-subscribe --
   Justificación: todas las mutaciones de este facade son server-confirmed
   por diseño (cierre de periodo irreversible INV-T01, aprobación de
   estudiantes INV-T02, config de calificación INV-U06). Ver JSDoc de la
   clase para detalles. Un rollback local sería inseguro. */
import { Injectable, inject, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { forkJoin } from 'rxjs';

import { Observable } from 'rxjs';

import { createLoader, facadeErrorHandler, logger, withRetry, type Loader } from '@core/helpers';
import { ErrorHandlerService, SwService } from '@core/services';
import {
	UI_SUMMARIES,
	UI_SALONES_SUCCESS_MESSAGES,
	UI_SALONES_ERROR_DETAILS,
	UI_SALONES_CONFIRM_HEADERS,
	UI_ADMIN_ERROR_DETAILS,
	UI_ERROR_CODES,
} from '@shared/constants';
import { SedesApiService } from '@features/intranet/pages/admin/users/services/sedes-api.service';
import { SedeSimpleDto } from '@features/intranet/pages/admin/users/models';

import { ClassroomsAdminApiService } from './salones-admin-api.service';
import { ClassroomsAdminStore } from './salones-admin.store';
import {
	NivelEducativo,
	CrearConfiguracionCalificacionDto,
	ActualizarConfiguracionCalificacionDto,
	AprobarEstudianteDto,
	AprobacionMasivaDto,
	CrearPeriodoAcademicoDto,
	CrearSalonDto,
	SeccionSimpleDto,
} from '../models';

/** Recurso de la lista de salones; el interceptor de mutaciones de periodo no lo invalida. */
const SALONES_ADMIN_CACHE_PATTERN = '/api/AprobacionEstudiante/salones-admin';

/**
 * Orquestación de operaciones sobre salones admin.
 *
 * **Nota sobre optimistic UI**: Este facade NO usa `WalFacadeHelper` porque sus
 * operaciones son críticas del dominio con invariantes backend irreversibles:
 *
 * - `crearConfiguracion` / `actualizarConfiguracion`: cambia el sistema de
 *   calificación (NUMERICO/LITERAL) del nivel completo (`INV-U06`). No es
 *   un CRUD por fila — es configuración de un sistema que afecta todo el año.
 * - `cerrarPeriodo`: **IRREVERSIBLE** (`INV-T01` de business-rules §9). Crea
 *   salones destino del siguiente año, habilita aprobaciones. Fingir el cambio
 *   local y revertir sería inseguro.
 * - `aprobarEstudiante` / `aprobarMasivo`: batch que progresa estudiantes entre
 *   años (`INV-T02`, `INV-V01`-`INV-V03`). El backend es la fuente de verdad
 *   de la progresión — el facade solo consulta el resultado.
 *
 * Cualquier rollback local aquí dejaría al usuario viendo un estado que no
 * existe en el backend. Por eso todas esperan confirmación del servidor
 * **antes** de mutar el store. Si en el futuro alguna operación se vuelve
 * verdaderamente CRUD (ej: editar un salón por sus campos), **migrar esa
 * operación sí** a `WalFacadeHelper`.
 */
@Injectable({ providedIn: 'root' })
export class ClassroomsAdminFacade {
	// #region Dependencias
	private api = inject(ClassroomsAdminApiService);
	private sedesApi = inject(SedesApiService);
	private store = inject(ClassroomsAdminStore);
	private errorHandler = inject(ErrorHandlerService);
	private swService = inject(SwService);
	private destroyRef = inject(DestroyRef);
	private readonly errHandler = facadeErrorHandler({
		tag: 'ClassroomsAdminFacade',
		errorHandler: this.errorHandler,
	});
	private readonly horariosLoader = this.loaderFor((v) => this.store.setHorariosLoading(v));
	private readonly asistenciaLoader = this.loaderFor((v) => this.store.setAsistenciaLoading(v));
	private readonly notasLoader = this.loaderFor((v) => this.store.setNotasLoading(v));
	// #endregion

	// #region Estado expuesto
	readonly vm = this.store.vm;
	// #endregion

	// #region Comandos de carga

	/** Carga inicial: salones + periodos + configuraciones en paralelo */
	loadAll(): void {
		this.store.setLoading(true);
		this.store.setTableReady(false);
		this.store.setStatsReady(false);
		this.store.setError(null);

		const anio = this.store.filtroAnio();
		const esVerano = this.store.esVerano();

		forkJoin({
			salones: this.api.getSalonesAdmin(anio, esVerano),
			periodos: this.api.getPeriodosPorAnio(anio),
			configuraciones: this.api.getConfiguracionesPorAnio(anio),
		})
			.pipe(
				withRetry({ tag: 'ClassroomsAdminFacade:loadAll' }),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe({
				next: ({ salones, periodos, configuraciones }) => {
					this.store.setSalones(salones);
					this.store.setPeriodos(periodos);
					this.store.setConfiguraciones(configuraciones);
					this.store.setStatsReady(true);
					this.store.setTableReady(true);
					this.store.setLoading(false);
				},
				error: (err) => {
					logger.error('Error al cargar datos de salones admin:', err);
					this.errorHandler.showError(UI_SUMMARIES.error, UI_ADMIN_ERROR_DETAILS.loadHorariosData);
					this.store.setError(UI_ADMIN_ERROR_DETAILS.loadHorariosData);
					this.store.setLoading(false);
				},
			});
	}

	/** Recarga solo salones (después de operaciones) */
	refreshSalones(): void {
		this.store.setLoading(true);
		const anio = this.store.filtroAnio();
		const esVerano = this.store.esVerano();

		this.api
			.getSalonesAdmin(anio, esVerano)
			.pipe(
				withRetry({ tag: 'ClassroomsAdminFacade:refreshSalones' }),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe({
				next: (salones) => {
					this.store.setSalones(salones);
					this.store.setLoading(false);
				},
				error: (err) => {
					logger.error('Error al refrescar salones:', err);
					this.store.setLoading(false);
				},
			});
	}
	// #endregion

	// #region Comandos de configuración

	crearConfiguracion(dto: CrearConfiguracionCalificacionDto): void {
		this.store.setLoading(true);

		this.api
			.crearConfiguracion(dto)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (ok) => {
					if (ok) {
						this.errorHandler.showSuccess(UI_SALONES_CONFIRM_HEADERS.configCreated, UI_SALONES_SUCCESS_MESSAGES.configCreated);
						this.store.closeConfigDialog();
						this.refreshConfiguraciones();
					} else {
						this.errorHandler.showError(UI_SUMMARIES.error, UI_SALONES_ERROR_DETAILS.createConfig);
					}
					this.store.setLoading(false);
				},
				error: () => {
					this.errorHandler.showError(UI_SUMMARIES.error, UI_SALONES_ERROR_DETAILS.createConfig);
					this.store.setLoading(false);
				},
			});
	}

	actualizarConfiguracion(id: number, dto: ActualizarConfiguracionCalificacionDto): void {
		this.store.setLoading(true);

		this.api
			.actualizarConfiguracion(id, dto)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (ok) => {
					if (ok) {
						this.errorHandler.showSuccess(UI_SALONES_CONFIRM_HEADERS.configUpdated, UI_SALONES_SUCCESS_MESSAGES.configUpdated);
						this.store.closeConfigDialog();
						this.refreshConfiguraciones();
					} else {
						this.errorHandler.showError(UI_SUMMARIES.error, UI_SALONES_ERROR_DETAILS.updateConfig);
					}
					this.store.setLoading(false);
				},
				error: () => {
					this.errorHandler.showError(UI_SUMMARIES.error, UI_SALONES_ERROR_DETAILS.updateConfig);
					this.store.setLoading(false);
				},
			});
	}

	private refreshConfiguraciones(): void {
		this.api.getConfiguracionesPorAnio(this.store.filtroAnio())
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe((configs) => this.store.setConfiguraciones(configs));
	}
	// #endregion

	// #region Comandos de periodo

	crearPeriodo(dto: CrearPeriodoAcademicoDto): void {
		this.store.setLoading(true);

		this.api
			.crearPeriodo(dto)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (ok) => {
					if (ok) {
						this.errorHandler.showSuccess(UI_SALONES_CONFIRM_HEADERS.periodoCreated, UI_SALONES_SUCCESS_MESSAGES.periodoCreated(dto.nivel));
						this.refreshPeriodos();
					} else {
						this.errorHandler.showError(UI_SUMMARIES.error, UI_SALONES_ERROR_DETAILS.createPeriodo);
					}
					this.store.setLoading(false);
				},
				error: () => {
					this.errorHandler.showError(UI_SUMMARIES.error, UI_SALONES_ERROR_DETAILS.createPeriodo);
					this.store.setLoading(false);
				},
			});
	}

	cerrarPeriodo(periodoId: number): void {
		this.store.setLoading(true);

		this.api
			.cerrarPeriodo(periodoId)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (resultado) => {
					if (resultado) {
						this.errorHandler.showSuccess(UI_SALONES_SUCCESS_MESSAGES.periodoClosed, `Se crearon ${resultado.salonesCreados} salones para el próximo año. ${resultado.estudiantesPendientes} estudiantes pendientes de aprobación.`, 8000);
						this.store.closeCerrarPeriodoDialog();
						this.loadAll();
					} else {
						this.errorHandler.showError(UI_SUMMARIES.error, UI_SALONES_ERROR_DETAILS.closePeriodo);
					}
					this.store.setLoading(false);
				},
				error: () => {
					this.errorHandler.showError(UI_SUMMARIES.error, UI_SALONES_ERROR_DETAILS.closePeriodo);
					this.store.setLoading(false);
				},
			});
	}

	/**
	 * DEV-ONLY: reabre un periodo cerrado para QA en BD TEST (visible solo con `environment.debug.testTools`).
	 * El interceptor solo invalida `/api/PeriodoAcademico`; la lista de salones vive bajo otro recurso
	 * y el SWR la serviría vieja, así que se invalida a mano antes de recargar todo (H23).
	 */
	reabrirPeriodoDev(periodoId: number): void {
		this.store.setLoading(true);

		this.api
			.reabrirPeriodoDev(periodoId)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: () => {
					this.errorHandler.showSuccess(UI_SUMMARIES.success, UI_SALONES_SUCCESS_MESSAGES.periodoReopenedDev, 6000);
					void this.swService.invalidateCacheByPattern(SALONES_ADMIN_CACHE_PATTERN).then(() => this.loadAll());
				},
				error: (err: unknown) => {
					const detail =
						err instanceof HttpErrorResponse && err.status === 404
							? UI_SALONES_ERROR_DETAILS.reopenPeriodoDevUnavailable
							: UI_SALONES_ERROR_DETAILS.reopenPeriodoDev;
					this.errorHandler.showError(UI_SUMMARIES.error, detail);
					this.store.setLoading(false);
				},
			});
	}

	private refreshPeriodos(): void {
		this.api.getPeriodosPorAnio(this.store.filtroAnio())
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe((periodos) => this.store.setPeriodos(periodos));
	}
	// #endregion

	// #region Comandos de aprobación

	loadAprobaciones(salonId: number): void {
		this.store.setAprobacionesLoading(true);

		this.api
			.getEstudiantesPorSalon(salonId)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (estudiantes) => {
					this.store.setAprobaciones(estudiantes);
					this.store.setAprobacionesLoading(false);
				},
				error: (err) => {
					logger.error('Error al cargar estudiantes del salón:', err);
					this.store.setAprobacionesLoading(false);
				},
			});
	}

	aprobarEstudiante(dto: AprobarEstudianteDto): void {
		this.api
			.aprobarEstudiante(dto)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (ok) => {
					if (ok) {
						this.store.updateAprobacion(dto.estudianteId, {
							estado: dto.estado,
							esVacacional: dto.esVacacional,
							promedioFinal: dto.promedioFinal,
							observacion: dto.observacion,
						});
						this.refreshSalones();
					} else {
						this.errorHandler.showError(UI_SUMMARIES.error, UI_SALONES_ERROR_DETAILS.aprobarEstudiante);
					}
				},
				error: () => {
					this.errorHandler.showError(UI_SUMMARIES.error, UI_SALONES_ERROR_DETAILS.aprobarEstudiante);
				},
			});
	}

	aprobarMasivo(dto: AprobacionMasivaDto): void {
		this.store.setAprobacionesLoading(true);

		this.api
			.aprobarMasivo(dto)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (resultado) => {
					if (resultado) {
						const detail = resultado.failed > 0
							? `${resultado.succeeded} exitosos, ${resultado.failed} fallidos de ${resultado.total}`
							: `${resultado.succeeded} de ${resultado.total} procesados correctamente`;
						this.errorHandler.showSuccess(UI_SALONES_CONFIRM_HEADERS.aprobacionMasiva, detail, 5000);
						const salonId = this.store.selectedSalonId();
						if (salonId) this.loadAprobaciones(salonId);
						this.refreshSalones();
					} else {
						this.errorHandler.showError(UI_SUMMARIES.error, UI_SALONES_ERROR_DETAILS.aprobarMasivo);
					}
					this.store.setAprobacionesLoading(false);
				},
				error: () => {
					this.errorHandler.showError(UI_SUMMARIES.error, UI_SALONES_ERROR_DETAILS.aprobarMasivo);
					this.store.setAprobacionesLoading(false);
				},
			});
	}
	// #endregion

	// #region Comandos de salon detail

	loadHorariosSalon(salonId: number): void {
		this.horariosLoader.run(this.api.getHorariosPorSalon(salonId), {
			action: 'cargar horarios del salón',
			notify: false,
			onData: (horarios) => this.store.setSalonHorarios(horarios),
		});
	}

	loadAsistenciaSalon(grado: string, seccion: string, mes: number, anio: number): void {
		this.asistenciaLoader.run(this.api.getAsistenciaMensual(grado, seccion, mes, anio), {
			action: 'cargar asistencia del salón',
			notify: false,
			onData: (asistencia) => this.store.setSalonAsistencia(asistencia),
		});
	}

	loadNotasSalon(salonId: number, cursoId: number): void {
		this.notasLoader.run(this.api.getNotasSalon(salonId, cursoId), {
			action: 'cargar notas del salón',
			notify: false,
			onData: (notas) => this.store.setSalonNotas(notas),
		});
	}

	private loaderFor(setLoading: (loading: boolean) => void): Loader {
		return createLoader({
			tag: 'ClassroomsAdminFacade',
			destroyRef: this.destroyRef,
			errHandler: this.errHandler,
			setLoading,
		});
	}
	// #endregion

	// #region Comandos de UI

	setNivel(nivel: NivelEducativo): void {
		this.store.setSelectedNivel(nivel);
	}
	setAnio(anio: number): void {
		this.store.setFiltroAnio(anio);
		this.loadAll();
	}
	setEsVerano(esVerano: boolean): void {
		this.store.setEsVerano(esVerano);
		this.loadAll();
	}

	openConfigDialog(): void {
		this.store.openConfigDialog();
	}
	closeConfigDialog(): void {
		this.store.closeConfigDialog();
	}
	openCerrarPeriodoDialog(): void {
		this.store.openCerrarPeriodoDialog();
	}
	closeCerrarPeriodoDialog(): void {
		this.store.closeCerrarPeriodoDialog();
	}
	closeSalonDialog(): void {
		this.store.closeSalonDialog();
	}
	openConfirmDialog(): void {
		this.store.openConfirmDialog();
	}
	closeConfirmDialog(): void {
		this.store.closeConfirmDialog();
	}
	openNuevoSalonDialog(): void {
		this.store.openNuevoSalonDialog();
	}
	closeNuevoSalonDialog(): void {
		this.store.closeNuevoSalonDialog();
	}

	/** Catálogo de secciones para el formulario de "Nuevo Salón". */
	getSecciones(): Observable<SeccionSimpleDto[]> {
		return this.api.getSecciones();
	}

	/** Catálogo de sedes para el formulario de "Nuevo Salón". */
	getSedes(): Observable<SedeSimpleDto[]> {
		return this.sedesApi.listar();
	}

	crearSalon(dto: CrearSalonDto): void {
		this.store.setLoading(true);

		this.api
			.crearSalon(dto)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (ok) => {
					if (ok) {
						this.errorHandler.showSuccess(UI_SALONES_CONFIRM_HEADERS.salonCreated, UI_SALONES_SUCCESS_MESSAGES.salonCreated);
						this.store.closeNuevoSalonDialog();
						this.loadAll();
					} else {
						this.errorHandler.showError(UI_SUMMARIES.error, UI_SALONES_ERROR_DETAILS.createSalon);
					}
					this.store.setLoading(false);
				},
				error: (err: unknown) => {
					const errorCode =
						err instanceof HttpErrorResponse ? (err.error?.errorCode as string | undefined) : undefined;
					const message =
						(errorCode && UI_ERROR_CODES[errorCode]) || UI_SALONES_ERROR_DETAILS.createSalon;
					this.errorHandler.showError(UI_SUMMARIES.error, message);
					this.store.setLoading(false);
				},
			});
	}

	openSalonDialog(salonId: number): void {
		this.store.openSalonDialog(salonId);
		this.loadAprobaciones(salonId);
		this.loadHorariosSalon(salonId);
	}
	// #endregion
}
