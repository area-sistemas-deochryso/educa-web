import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { getEstadoToggleDeltas, getEstadoRollbackDeltas, facadeErrorHandler } from '@core/helpers';
import { ErrorHandlerService, WalFacadeHelper } from '@core/services';
import { environment } from '@config';
import { getDiaLabel, type ImportarHorariosRequest } from '../helpers/horario-import.config';
import {
  type HorarioAsignarEstudiantesDto,
  type HorarioAsignarEstudiantesSalonDto,
  type HorarioAsignarProfesorDto,
  type DiaSemana,
  type HorarioCreateDto,
  type HorarioUpdateDto,
} from '../models/horario.interface';
import {
  UI_HORARIOS_SUCCESS_MESSAGES,
  UI_HORARIOS_SUCCESS_MESSAGES_DYNAMIC,
  UI_SUMMARIES,
} from '@app/shared/constants';
import { HORARIO_ERROR_POLICY } from '../helpers/horario-error.utils';
import { SchedulesApiService } from './horarios-api.service';
import { SchedulesAssignmentService } from './horarios-assignment.service';
import { SchedulesDataFacade } from './horarios-data.facade';
import { SchedulesStore } from './horarios.store';

/**
 * CRUD facade: create, update, delete, toggle, assignment operations.
 * Delegates refresh to SchedulesDataFacade after mutations.
 */
export interface CreateHorarioOptions {
  /** C4: tras crear, asignar a todos los estudiantes del salón (`POST /{id}/asignar-todos-estudiantes`). */
  asignarTodosEstudiantes?: boolean;
}

interface CreateBatch {
  total: number;
  pendientes: number;
  confirmados: number;
  ids: number[];
}

@Injectable({ providedIn: 'root' })
export class SchedulesCrudFacade {
  private api = inject(SchedulesApiService);
  private store = inject(SchedulesStore);
  private dataFacade = inject(SchedulesDataFacade);
  private assignment = inject(SchedulesAssignmentService);
  private errorHandler = inject(ErrorHandlerService);
  private wal = inject(WalFacadeHelper);
  private readonly apiUrl = `${environment.apiUrl}/api/horario`;
  private readonly errHandler = facadeErrorHandler({
    tag: 'SchedulesCrudFacade',
    errorHandler: this.errorHandler,
    policy: HORARIO_ERROR_POLICY,
  });

  // #region Comandos CRUD

  /**
   * CREAR un horario: atajo de `createForDays` con un solo día.
   */
  create(data: HorarioCreateDto, options: CreateHorarioOptions = {}): void {
    const { diaSemana, ...base } = data;
    this.createForDays(base, [diaSemana], options);
  }

  /**
   * CREAR el mismo bloque en varios días (C3): un POST por día. La cola del WAL los envía en
   * secuencia y cada uno confirma o falla por separado (un cruce en un día no frena los demás).
   * Con `asignarTodosEstudiantes` (C4), cada horario creado encadena la asignación de todo el salón.
   * Al terminar el lote: un refresco y un solo aviso; el detalle se abre solo si fue un horario.
   */
  createForDays(
    base: Omit<HorarioCreateDto, 'diaSemana'>,
    dias: readonly DiaSemana[],
    options: CreateHorarioOptions = {},
  ): void {
    if (dias.length === 0) return;
    this.store.formStore.rememberDuration(base.horaInicio, base.horaFin);

    const lote: CreateBatch = { total: dias.length, pendientes: dias.length, confirmados: 0, ids: [] };
    const settle = (): void => {
      lote.pendientes--;
      if (lote.pendientes === 0) this.finishCreateBatch(lote);
    };

    for (const diaSemana of dias) {
      const data: HorarioCreateDto = { ...base, diaSemana };
      this.wal.execute({
        operation: 'CREATE',
        resourceType: 'horarios',
        endpoint: this.apiUrl,
        method: 'POST',
        payload: data,
        http$: () => this.api.create(data),
        onCommit: (created) => {
          this.store.incrementarEstadistica('totalHorarios', 1);
          this.store.incrementarEstadistica('horariosActivos', 1);
          lote.confirmados++;
          if (created?.id) {
            lote.ids.push(created.id);
            if (options.asignarTodosEstudiantes) {
              this.assignment.asignarTodosEstudiantes(created.id, base.usuarioReg, this.assignmentCallbacks, {
                quiet: true,
              });
            }
          }
          settle();
        },
        onError: (err) => {
          this.errHandler.handle(err, dias.length > 1 ? `crear el horario del ${getDiaLabel(diaSemana)}` : 'crear horario');
          settle();
        },
        optimistic: {
          apply: () => {
            this.store.formStore.closeDialog();
          },
          rollback: () => {},
        },
      });
    }
  }

  private finishCreateBatch(lote: CreateBatch): void {
    if (lote.confirmados === 0) return;
    this.dataFacade.silentRefreshAfterCrud();
    this.errorHandler.showSuccess(
      UI_SUMMARIES.success,
      lote.total === 1
        ? UI_HORARIOS_SUCCESS_MESSAGES.created
        : UI_HORARIOS_SUCCESS_MESSAGES_DYNAMIC.createdMany(lote.confirmados, lote.total),
    );
    if (lote.total === 1 && lote.ids.length === 1) this.dataFacade.loadDetalle(lote.ids[0]);
  }

  /**
   * EDITAR: Optimistic quirurgical update + WAL
   */
  update(id: number, data: HorarioUpdateDto): void {
    const endpoint = `${this.apiUrl}/${id}`;
    const horarioActual = this.store.horarios().find((h) => h.id === id);

    // Snapshot para rollback
    const previousData = horarioActual
      ? {
          diaSemana: horarioActual.diaSemana,
          diaSemanaDescripcion: horarioActual.diaSemanaDescripcion,
          horaInicio: horarioActual.horaInicio,
          horaFin: horarioActual.horaFin,
          salonId: horarioActual.salonId,
          salonDescripcion: horarioActual.salonDescripcion,
          cursoId: horarioActual.cursoId,
          cursoNombre: horarioActual.cursoNombre,
          profesorId: horarioActual.profesorId,
          profesorNombreCompleto: horarioActual.profesorNombreCompleto,
        }
      : null;

    this.wal.execute({
      operation: 'UPDATE',
      resourceType: 'horarios',
      resourceId: id,
      endpoint,
      method: 'PUT',
      payload: { ...data, rowVersion: horarioActual?.rowVersion },
      http$: () => this.api.update(id, { ...data, rowVersion: horarioActual?.rowVersion }),
      onCommit: (updated) => {
        this.store.updateHorario(id, {
          diaSemana: updated.diaSemana,
          diaSemanaDescripcion: updated.diaSemanaDescripcion,
          horaInicio: updated.horaInicio,
          horaFin: updated.horaFin,
          salonId: updated.salonId,
          salonDescripcion: updated.salonDescripcion,
          cursoId: updated.cursoId,
          cursoNombre: updated.cursoNombre,
          profesorId: updated.profesorId,
          profesorNombreCompleto: updated.profesorNombreCompleto,
        });

        // Actualizar stats si cambió el profesor
        if (horarioActual) {
          if (horarioActual.profesorId === null && updated.profesorId !== null) {
            this.store.incrementarEstadistica('horariosSinProfesor', -1);
          } else if (horarioActual.profesorId !== null && updated.profesorId === null) {
            this.store.incrementarEstadistica('horariosSinProfesor', 1);
          }
        }

        this.dataFacade.silentRefreshAfterCrud();
        this.errorHandler.showSuccess(
          UI_SUMMARIES.success,
          UI_HORARIOS_SUCCESS_MESSAGES.updated
        );
        if (updated.profesorId === null) {
          this.dataFacade.loadDetalle(id);
        }
      },
      onError: (err) => {
        this.errHandler.handle(err, 'actualizar horario');
      },
      optimistic: {
        apply: () => {
          this.store.updateHorario(id, {
            diaSemana: data.diaSemana,
            horaInicio: data.horaInicio,
            horaFin: data.horaFin,
            salonId: data.salonId,
            cursoId: data.cursoId,
          });
          this.store.formStore.closeDialog();
        },
        rollback: () => {
          if (previousData) {
            this.store.updateHorario(id, previousData);
          }
        },
      },
    });
  }

  /**
   * TOGGLE: Optimistic toggle + WAL
   */
  toggleEstado(id: number, estadoActual: boolean): void {
    const nuevoEstado = !estadoActual;
    const endpoint = `${this.apiUrl}/${id}/toggle-estado`;
    // `horariosSinProfesor` cuenta solo activos-sin-profesor (mismo criterio que `delete`):
    // desactivar uno lo resta, reactivarlo lo vuelve a sumar.
    const sinProfesor = this.store.horarios().find((h) => h.id === id)?.profesorId === null;
    const sinProfesorDelta = sinProfesor ? (estadoActual ? -1 : 1) : 0;

    this.wal.execute({
      operation: 'TOGGLE',
      resourceType: 'horarios',
      resourceId: id,
      endpoint,
      method: 'PUT',
      payload: { estado: nuevoEstado },
      http$: () => this.api.toggleEstado(id),
      onCommit: () => {
        this.errorHandler.showSuccess(
          UI_SUMMARIES.success,
          UI_HORARIOS_SUCCESS_MESSAGES_DYNAMIC.toggleEstado(nuevoEstado)
        );
      },
      onError: (err) => {
        this.errHandler.handle(err, 'cambiar estado de horario');
      },
      optimistic: {
        apply: () => {
          const { activosDelta, inactivosDelta } = getEstadoToggleDeltas(estadoActual);
          this.store.toggleHorarioEstado(id);
          this.store.incrementarEstadistica('horariosActivos', activosDelta);
          this.store.incrementarEstadistica('horariosInactivos', inactivosDelta);
          if (sinProfesorDelta) this.store.incrementarEstadistica('horariosSinProfesor', sinProfesorDelta);
        },
        rollback: () => {
          const { activosDelta, inactivosDelta } = getEstadoRollbackDeltas(estadoActual);
          this.store.toggleHorarioEstado(id);
          this.store.incrementarEstadistica('horariosActivos', activosDelta);
          this.store.incrementarEstadistica('horariosInactivos', inactivosDelta);
          if (sinProfesorDelta) this.store.incrementarEstadistica('horariosSinProfesor', -sinProfesorDelta);
        },
      },
    });
  }

  // #endregion
  // #region Comando de importación

  importarHorarios(request: ImportarHorariosRequest): void {
    this.store.setImportLoading(true);

    firstValueFrom(this.api.importarHorarios(request))
      .then((result) => {
        this.store.setImportResult(result);
        this.store.setImportLoading(false);

        if (result.creados > 0) {
          this.dataFacade.silentRefreshAfterCrud();
          this.errorHandler.showSuccess(
            UI_SUMMARIES.success,
            `${result.creados} horario(s) importado(s) correctamente`,
          );
        }
      })
      .catch((err) => {
        this.store.setImportLoading(false);
        this.errHandler.handle(err, 'importar horarios');
      });
  }

  // #endregion
  // #region Comandos de asignación (delegados a SchedulesAssignmentService)

  private get assignmentCallbacks() {
    return {
      refreshHorarios: () => this.dataFacade.silentRefreshAfterCrud(),
      loadDetalle: (id: number) => this.dataFacade.loadDetalle(id, true),
    };
  }

  asignarProfesor(data: HorarioAsignarProfesorDto): void {
    this.assignment.asignarProfesor(data, this.assignmentCallbacks);
  }

  asignarEstudiantes(data: HorarioAsignarEstudiantesDto): void {
    this.assignment.asignarEstudiantes(data, this.assignmentCallbacks);
  }

  asignarTodosEstudiantes(horarioId: number, usuarioReg: string): void {
    this.assignment.asignarTodosEstudiantes(horarioId, usuarioReg, this.assignmentCallbacks);
  }

  /** Brief 1009: los estudiantes quedan en todos los horarios activos del salón (una request). */
  asignarEstudiantesATodosLosHorarios(salonId: number, data: HorarioAsignarEstudiantesSalonDto, horarioAbiertoId: number | null): void {
    this.assignment.asignarEstudiantesATodosLosHorarios(salonId, data, this.assignmentCallbacks, horarioAbiertoId);
  }

  desasignarProfesor(horarioId: number, usuarioMod: string): void {
    this.assignment.desasignarProfesor(horarioId, usuarioMod, this.assignmentCallbacks);
  }

  desasignarEstudiante(horarioId: number, estudianteId: number): void {
    this.assignment.desasignarEstudiante(horarioId, estudianteId, this.assignmentCallbacks);
  }

  // #endregion
}
