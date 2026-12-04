import { inject, Injectable } from '@angular/core';

import { ErrorHandlerService } from '@core/services';
import {
  UI_ADMIN_ERROR_DETAILS,
  UI_SUMMARIES,
} from '@app/shared/constants';
import { addMinutes, durationMinutes, suggestNextSlot } from '../helpers/horario-form.utils';
import type { EmptySlotClickEvent, HorarioFormData } from '../models/horario.interface';
import { SchedulesStore } from './horarios.store';

/**
 * UI facade: dialog/drawer visibility, form state, wizard steps, curso dialog.
 * Shares SchedulesStore with sibling facades.
 */
@Injectable({ providedIn: 'root' })
export class SchedulesUiFacade {
  private store = inject(SchedulesStore);
  private errorHandler = inject(ErrorHandlerService);

  // #region Exponer estado del store
  readonly vm = this.store.vm;

  // #endregion
  // #region Comandos de dialog

  /**
   * Abrir dialog para crear nuevo horario. Con un salón elegido en la vista «Por salón» (C1),
   * el formulario arranca con ese salón; la hora de fin sigue la última duración creada (C6).
   */
  openNewDialog(salonId: number | null = null): void {
    const form = this.store.formStore;
    form.clearFormData();
    form.setEditingId(null);
    form.resetWizard();

    const { horaInicio } = form.formData();
    form.setFormData({ salonId, horaFin: addMinutes(horaInicio, form.lastDurationMin()) });
    form.openDialog();
  }

  /** Crear desde una celda vacía (C2): el día y la hora de la celda cuentan como elegidos por el admin. */
  openNewDialogWithContext(context: EmptySlotClickEvent): void {
    const form = this.store.formStore;
    form.clearFormData();
    form.setEditingId(null);
    form.resetWizard();

    form.setFormData({
      diaSemana: context.dia,
      horaInicio: context.hora,
      horaFin: addMinutes(context.hora, form.lastDurationMin()),
      salonId: context.salonId ?? null,
    });
    form.markHorasElegidas();
    form.openDialog();
  }

  /**
   * Cambio de un campo del formulario. Pasa siempre por `setFormData`: mutar el objeto del
   * signal (lo que hacía `[(ngModel)]="formData().x"`) dejaba `formValid` sin recalcular.
   *
   * C6: al mover la hora de inicio, la de fin la acompaña conservando la duración. Al crear,
   * mientras el admin no haya tocado las horas, elegir día y salón propone el hueco que sigue
   * al último bloque de ese salón ese día.
   */
  updateForm(patch: Partial<HorarioFormData>): void {
    const form = this.store.formStore;
    const current = form.formData();
    const next: Partial<HorarioFormData> = { ...patch };

    if (patch.horaInicio !== undefined || patch.horaFin !== undefined) {
      form.markHorasElegidas();
    }

    if (patch.horaInicio && patch.horaFin === undefined) {
      const duracion = durationMinutes(current.horaInicio, current.horaFin) ?? form.lastDurationMin();
      next.horaFin = addMinutes(patch.horaInicio, duracion);
    }

    if (form.isCreating() && !form.horasElegidas() && (patch.diaSemana !== undefined || patch.salonId !== undefined)) {
      const merged = { ...current, ...next };
      const slot = suggestNextSlot(this.store.horarios(), merged.salonId, merged.diaSemana, form.lastDurationMin());
      if (slot) Object.assign(next, slot);
    }

    form.setFormData(next);
  }

  /**
   * Abrir dialog para editar horario existente
   */
  openEditDialog(id: number): void {
    const horario = this.store.horarios().find((h) => h.id === id);
    if (!horario) {
      this.errorHandler.showError(UI_SUMMARIES.error, UI_ADMIN_ERROR_DETAILS.horarioNotFound);
      return;
    }

    this.store.formStore.setFormData({
      diaSemana: horario.diaSemana,
      diasExtra: [],
      horaInicio: horario.horaInicio,
      horaFin: horario.horaFin,
      salonId: horario.salonId,
      cursoId: horario.cursoId,
      profesorId: horario.profesorId,
      estudianteIds: null,
    });
    this.store.formStore.setEditingId(id);
    this.store.formStore.resetWizard();
    this.store.formStore.openDialog();
  }

  /**
   * Cerrar dialog y limpiar formulario
   */
  closeDialog(): void {
    this.store.formStore.closeDialog();
  }

  // #endregion
  // #region Comandos de curso dialog

  /**
   * Abrir modal de selección de cursos por nivel
   */
  openCursoDialog(): void {
    this.store.formStore.openCursoDialog();
  }

  /**
   * Cerrar modal de selección de cursos
   */
  closeCursoDialog(): void {
    this.store.formStore.closeCursoDialog();
  }

  /**
   * Seleccionar un curso desde el modal
   */
  selectCurso(cursoId: number): void {
    this.store.formStore.setFormData({ cursoId });
    this.store.formStore.closeCursoDialog();
  }

  // #endregion
  // #region Comandos de import dialog

  openImportDialog(): void {
    this.store.openImportDialog();
  }

  closeImportDialog(): void {
    this.store.closeImportDialog();
  }

  // #endregion
  // #region Comandos de detail drawer

  /**
   * Cerrar drawer de detalle
   */
  closeDetailDrawer(): void {
    this.store.closeDetailDrawer();
  }

  // #endregion
  // #region Comandos de wizard

  /**
   * Avanzar en el wizard
   */
  nextWizardStep(): void {
    this.store.formStore.nextStep();
  }

  /**
   * Retroceder en el wizard
   */
  prevWizardStep(): void {
    this.store.formStore.prevStep();
  }

  // #endregion
}
