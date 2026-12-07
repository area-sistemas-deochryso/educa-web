import { DestroyRef, inject, Injectable } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';

import { createLoader, facadeErrorHandler, logger, withRetry, resolveErrorMessage } from '@core/helpers';
import type { Loader } from '@core/helpers';
import { ErrorHandlerService, SwService, WalCrossTabRefetchService } from '@core/services';
import {
  UI_ADMIN_ERROR_DETAILS,
  UI_SUMMARIES,
} from '@app/shared/constants';
import { CursosApiService } from './cursos-api.service';
import { SchedulesApiService } from './horarios-api.service';
import { SchedulesStore } from './horarios.store';
import type {
  DiaSemana,
  HorarioCompletitudFiltro,
  HorarioValidationStatus,
  HorarioVistaType,
} from '../models/horario.interface';
import { ProfesorCursoApiService } from './profesor-curso-api.service';
import { ProfesoresApiService } from './profesores-api.service';
import { ClassroomsApiService } from './salones-api.service';

/**
 * Data facade: list loading, refresh, detail, stats, filters, pagination.
 * Shares SchedulesStore with sibling facades.
 */
@Injectable({ providedIn: 'root' })
export class SchedulesDataFacade {
  private api = inject(SchedulesApiService);
  private salonesApi = inject(ClassroomsApiService);
  private cursosApi = inject(CursosApiService);
  private profesoresApi = inject(ProfesoresApiService);
  private profesorCursoApi = inject(ProfesorCursoApiService);
  private store = inject(SchedulesStore);
  private swService = inject(SwService);
  private errorHandler = inject(ErrorHandlerService);
  private crossTabRefetch = inject(WalCrossTabRefetchService);
  private destroyRef = inject(DestroyRef);
  private errHandler = facadeErrorHandler({ tag: 'SchedulesDataFacade', errorHandler: this.errorHandler });
  /** loadAll enciende y apaga juntos el loading de la lista y el de las opciones de filtros. */
  private allLoader = this.loaderFor((loading) => {
    this.store.setLoading(loading);
    this.store.setOptionsLoading(loading);
  });
  private bySalonLoader = this.loaderFor((loading) => this.store.setLoading(loading));
  private byProfesorLoader = this.loaderFor((loading) => this.store.setLoading(loading));
  private detalleLoader = this.loaderFor((loading) => this.store.setDetailLoading(loading));
  private refreshLoader = this.loaderFor((loading) => this.store.setLoading(loading));
  /** Refetch post-CRUD: no toca el loading para no interrumpir la UX. */
  private silentRefreshLoader = this.loaderFor(() => undefined);

  // #region Exponer estado del store
  readonly vm = this.store.vm;

  // #endregion

  constructor() {
    this.crossTabRefetch.subscribe({ resourceType: 'horarios', refetchItems: () => this.silentRefreshAfterCrud(), destroyRef: this.destroyRef });
  }

  // #region Comandos de carga

  /**
   * Cargar todos los horarios y opciones de filtros.
   * Profesores: carga solo sus horarios.
   * Admins: carga todos los horarios (sin paginación) con todas las opciones de filtros —
   * la vista agrupa por salón/profesor, por lo que necesita el conjunto completo para ser correcta.
   */
  loadAll(): void {
    if (this.store.loading()) return;
    this.store.clearError();

    const profesorId = this.store.currentProfesorId();

    if (profesorId !== null) {
      this.loadAllForProfesor(profesorId);
    } else {
      this.loadAllForAdmin();
    }
  }

  /**
   * Cargar horarios por salón
   */
  loadBySalon(salonId: number): void {
    if (this.store.loading()) return;
    this.store.filterStore.setFiltroSalon(salonId);

    this.bySalonLoader.run(
      this.api.getBySalon(salonId).pipe(withRetry({ tag: 'SchedulesDataFacade:loadBySalon' })),
      {
        action: 'cargar horarios por salón',
        onData: (horarios) => {
          this.store.setHorarios(horarios);
          this.calculateEstadisticas(horarios);
        },
        onError: (err) => this.store.setError(resolveErrorMessage(err, UI_ADMIN_ERROR_DETAILS.loadHorariosSalon)),
        toast: { summary: UI_SUMMARIES.error, detail: UI_ADMIN_ERROR_DETAILS.loadHorariosSalon },
      },
    );
  }

  /**
   * Cargar horarios por profesor
   */
  loadByProfesor(profesorId: number): void {
    if (this.store.loading()) return;
    this.store.filterStore.setFiltroProfesor(profesorId);

    this.byProfesorLoader.run(
      this.api.getByProfesor(profesorId).pipe(withRetry({ tag: 'SchedulesDataFacade:loadByProfesor' })),
      {
        action: 'cargar horarios por profesor',
        onData: (horarios) => {
          this.store.setHorarios(horarios);
          this.calculateEstadisticas(horarios);
        },
        onError: (err) => this.store.setError(resolveErrorMessage(err, UI_ADMIN_ERROR_DETAILS.loadHorariosProfesor)),
        toast: { summary: UI_SUMMARIES.error, detail: UI_ADMIN_ERROR_DETAILS.loadHorariosProfesor },
      },
    );
  }

  /**
   * Cargar detalle de un horario.
   * @param force Bypass el guard de reentrancia. Necesario en refrescos post-mutación
   * (asignar/desasignar profesor o estudiantes): si la GET original de apertura del
   * drawer seguía en vuelo, el guard descartaba en silencio el refresh con los datos
   * ya actualizados, dejando el conteo obsoleto hasta un reload manual.
   */
  loadDetalle(id: number, force = false): void {
    if (!force && this.store.detailLoading()) return;
    this.store.formStore.openDetailDrawer();

    this.detalleLoader.run(
      this.api.getById(id).pipe(withRetry({ tag: 'SchedulesDataFacade:loadDetalle' })),
      {
        action: 'cargar detalle de horario',
        onData: (detalle) => {
          if (detalle) {
            this.store.setHorarioDetalle(detalle);
            const modo = this.store.optionsStore.resolveModoForSalon(detalle.salonId);
            if (modo === 'PorCurso') {
              this.loadProfesoresCurso(detalle.cursoId, detalle.anio);
            }
            this.loadProfesoresCandidatos(id);
          } else {
            this.errorHandler.showError(
              UI_SUMMARIES.error,
              UI_ADMIN_ERROR_DETAILS.horarioNotFound
            );
            this.store.closeDetailDrawer();
          }
        },
        onError: () => this.store.closeDetailDrawer(),
        toast: { summary: UI_SUMMARIES.error, detail: UI_ADMIN_ERROR_DETAILS.horarioDetailLoad },
      },
    );
  }

  /**
   * Carga los profesores candidatos del horario (ya filtrados server-side por modo
   * de asignación y por conflicto de horario). No bloquea la apertura del drawer:
   * se dispara tras resolver el detalle, en paralelo a cualquier otra carga secundaria.
   */
  loadProfesoresCandidatos(horarioId: number): void {
    this.api
      .getProfesoresCandidatos(horarioId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (profesores) => this.store.setProfesoresCandidatosDetalle(profesores),
        error: (err) => {
          logger.error('Error al cargar profesores candidatos:', err);
          this.store.setProfesoresCandidatosDetalle([]);
        },
      });
  }

  /**
   * Carga los profesores asignados a un curso (modo PorCurso).
   * Se llama cuando se selecciona un curso en un salón con GRA_Orden >= 8.
   */
  loadProfesoresCurso(cursoId: number, anio: number): void {
    this.profesorCursoApi
      .listarPorCurso(cursoId, anio)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (profesoresCurso) => this.store.setProfesoresCurso(profesoresCurso),
        error: () => this.store.clearProfesoresCurso(),
      });
  }

  clearProfesoresCurso(): void {
    this.store.clearProfesoresCurso();
  }

  /**
   * Abre el diálogo de selección granular de estudiantes y carga los disponibles del salón.
   */
  loadEstudiantesDisponibles(horarioId: number): void {
    this.store.openStudentSelection(horarioId);

    this.api
      .getEstudiantesDisponibles(horarioId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (estudiantes) => this.store.setEstudiantesDisponibles(estudiantes),
        error: (err) => {
          logger.error('Error al cargar estudiantes disponibles:', err);
          this.errorHandler.showError(
            UI_SUMMARIES.error,
            resolveErrorMessage(err, UI_ADMIN_ERROR_DETAILS.loadHorariosData),
          );
          this.store.closeStudentSelection();
        },
      });
  }

  closeStudentSelection(): void {
    this.store.closeStudentSelection();
  }

  // #endregion
  // #region Comandos de filtros

  setFiltroSalon(salonId: number | null): void {
    this.store.filterStore.setFiltroSalon(salonId);
  }

  setFiltroProfesor(profesorId: number | null): void {
    this.store.filterStore.setFiltroProfesor(profesorId);
  }

  setFiltroDiaSemana(diaSemana: DiaSemana | null): void {
    this.store.filterStore.setFiltroDiaSemana(diaSemana);
  }

  setFiltroEstadoActivo(estadoActivo: boolean | null): void {
    this.store.filterStore.setFiltroEstadoActivo(estadoActivo);
  }

  setFiltroCompletitud(completitud: HorarioCompletitudFiltro | null): void {
    this.store.filterStore.setFiltroCompletitud(completitud);
  }

  clearFiltros(): void {
    this.store.filterStore.clearFiltros();
    this.loadAll();
  }

  setEsVerano(value: boolean): void {
    this.store.setEsVerano(value);
  }

  setVistaActual(vista: HorarioVistaType): void {
    this.store.filterStore.setVistaActual(vista);
  }

  selectEntity(entityId: number): void {
    this.store.filterStore.selectEntity(entityId);
  }

  // #endregion
  // #region Refetch y estadísticas

  /** Refresh manual (botón Actualizar): invalida cache SW + recarga completa. */
  refresh(): void {
    this.swService.invalidateCacheByPattern('/horario').then(() => {
      this.loadAll();
    });
  }

  /** Refetch silencioso post-CRUD: el interceptor ya invalidó el cache del SW. */
  silentRefreshAfterCrud(): void {
    this.refreshHorariosOnly(true);
  }

  /**
   * Refetch solo items (sin resetear skeletons ni opciones).
   * @param silent - Si true, no muestra loading (para refetch post-CRUD sin interrumpir UX)
   */
  refreshHorariosOnly(silent = false): void {
    const profesorId = this.store.currentProfesorId();
    const source$ = profesorId !== null ? this.api.getByProfesor(profesorId) : this.api.getAll({ incluirInactivos: true });

    (silent ? this.silentRefreshLoader : this.refreshLoader).run(
      source$.pipe(withRetry({ tag: 'SchedulesDataFacade:refreshHorariosOnly' })),
      {
        action: 'refrescar horarios',
        onData: (horarios) => {
          this.store.setHorarios(horarios);
          this.store.filterStore.setPaginationData(1, horarios.length, horarios.length);
          this.calculateEstadisticas(horarios);
        },
        onError: () => this.errorHandler.showError(UI_SUMMARIES.error, UI_ADMIN_ERROR_DETAILS.refreshData),
        notify: false,
      },
    );
  }

  /**
   * Calcular estadísticas desde los datos
   */
  private calculateEstadisticas(
    horarios: {
      estado: boolean;
      profesorId: number | null;
      cantidadEstudiantes: number;
      validationStatus: HorarioValidationStatus;
    }[],
  ): void {
    // La lista incluye archivados (incluirInactivos): «Total» los cuenta, pero los KPIs de
    // completitud y conflicto miden solo la operación activa.
    const activos = horarios.filter((h) => h.estado);
    const stats = {
      totalHorarios: horarios.length,
      horariosActivos: activos.length,
      horariosInactivos: horarios.length - activos.length,
      horariosConProfesor: activos.filter((h) => h.profesorId !== null).length,
      horariosSinProfesor: activos.filter((h) => h.profesorId === null).length,
      horariosSinEstudiantes: activos.filter((h) => h.cantidadEstudiantes === 0).length,
      horariosConConflicto: activos.filter(
        (h) => h.validationStatus === 'conflict' || h.validationStatus === 'conflict_incomplete',
      ).length,
    };
    this.store.setEstadisticas(stats);
  }

  // #endregion
  // #region Helpers privados

  private loadAllForAdmin(): void {
    this.allLoader.run(
      forkJoin({
        horarios: this.api.getAll({ incluirInactivos: true }),
        salones: this.salonesApi.listar(),
        cursos: this.cursosApi.listar(),
        profesores: this.profesoresApi.listar(),
      }).pipe(withRetry({ tag: 'SchedulesDataFacade:loadAll' })),
      {
        action: 'cargar datos de horarios',
        onData: ({ horarios, salones, cursos, profesores }) => {
          this.store.setHorarios(horarios);
          this.store.filterStore.setPaginationData(1, horarios.length, horarios.length);
          this.store.setSalonesDisponibles(salones);
          this.store.setCursosDisponibles(cursos);
          this.store.setProfesoresDisponibles(profesores);
          this.calculateEstadisticas(horarios);
          this.store.setStatsReady(true);
          this.store.setTableReady(true);
        },
        onError: (err) => this.store.setError(resolveErrorMessage(err, UI_ADMIN_ERROR_DETAILS.loadHorariosData)),
        toast: { summary: UI_SUMMARIES.error, detail: UI_ADMIN_ERROR_DETAILS.loadHorariosData },
      },
    );
  }

  private loadAllForProfesor(profesorId: number): void {
    this.allLoader.run(
      forkJoin({
        horarios: this.api.getByProfesor(profesorId),
        salones: this.salonesApi.listar(),
        cursos: this.cursosApi.listar(),
      }).pipe(withRetry({ tag: 'SchedulesDataFacade:loadAllProfesor' })),
      {
        action: 'cargar horarios del profesor',
        onData: ({ horarios, salones, cursos }) => {
          this.store.setHorarios(horarios);
          this.store.filterStore.setPaginationData(1, horarios.length, horarios.length);
          this.store.setSalonesDisponibles(salones);
          this.store.setCursosDisponibles(cursos);
          this.calculateEstadisticas(horarios);
          this.store.setStatsReady(true);
          this.store.setTableReady(true);
        },
        onError: (err) => this.store.setError(resolveErrorMessage(err, UI_ADMIN_ERROR_DETAILS.loadHorariosData)),
        toast: { summary: UI_SUMMARIES.error, detail: UI_ADMIN_ERROR_DETAILS.loadHorariosData },
      },
    );
  }

  private loaderFor(setLoading: (loading: boolean) => void): Loader {
    return createLoader({ tag: 'SchedulesDataFacade', destroyRef: this.destroyRef, errHandler: this.errHandler, setLoading });
  }

  // #endregion
}
