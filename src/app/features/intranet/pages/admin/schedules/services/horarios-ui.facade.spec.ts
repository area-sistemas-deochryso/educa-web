// * Behavior tests para SchedulesUiFacade — apertura del formulario y cambios de campo (brief 1006, C1/C6).
// #region Imports
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SchedulesUiFacade } from './horarios-ui.facade';
import { SchedulesStore } from './horarios.store';
import { ErrorHandlerService } from '@core/services';
import type { HorarioResponseDto } from '../models/horario.interface';
// #endregion

// #region Fixtures
function buildHorario(overrides: Partial<HorarioResponseDto> = {}): HorarioResponseDto {
	return {
		id: 1,
		diaSemana: 1,
		diaSemanaDescripcion: 'Lunes',
		horaInicio: '08:00',
		horaFin: '09:30',
		estado: true,
		salonId: 37,
		salonDescripcion: '2DO SECUNDARIA A',
		cursoId: 100,
		cursoNombre: 'Matemática',
		profesorId: null,
		profesorNombreCompleto: null,
		cantidadEstudiantes: 0,
		estudiantes: null,
		validationStatus: 'valid',
		rowVersion: 'v1',
		...overrides,
	};
}
// #endregion

describe('SchedulesUiFacade', () => {
	let facade: SchedulesUiFacade;
	let store: SchedulesStore;

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [
				SchedulesUiFacade,
				{ provide: ErrorHandlerService, useValue: { showError: vi.fn(), showSuccess: vi.fn() } },
			],
		});
		facade = TestBed.inject(SchedulesUiFacade);
		store = TestBed.inject(SchedulesStore);
		store.formStore.closeDialog();
		store.setHorarios([buildHorario()]);
	});

	describe('updateForm — validación reactiva (bug de [(ngModel)] mutando el signal)', () => {
		it('formValid sigue a cada cambio de campo, también al invalidarse', () => {
			facade.openNewDialog(37);
			facade.updateForm({ diaSemana: 2 });
			store.formStore.setFormData({ cursoId: 100 });
			expect(store.formStore.formValid()).toBe(true);

			facade.updateForm({ horaFin: '18:00' });

			expect(store.formStore.formValid()).toBe(false);
		});

		it('no muta el objeto anterior del formulario', () => {
			facade.openNewDialog();
			const antes = store.formStore.formData();
			facade.updateForm({ diaSemana: 3 });
			expect(antes.diaSemana).toBeNull();
			expect(store.formStore.formData().diaSemana).toBe(3);
		});
	});

	describe('C1 — salón del contexto', () => {
		it('«Nuevo Horario» arranca con el salón elegido', () => {
			facade.openNewDialog(37);
			expect(store.formStore.formData().salonId).toBe(37);
		});

		it('sin salón elegido el campo queda vacío', () => {
			facade.openNewDialog();
			expect(store.formStore.formData().salonId).toBeNull();
		});
	});

	describe('C6 — horas propuestas', () => {
		it('la hora de fin acompaña a la de inicio conservando la duración', () => {
			facade.openNewDialog();
			facade.updateForm({ horaFin: '07:45' });
			facade.updateForm({ horaInicio: '10:00' });
			expect(store.formStore.formData().horaFin).toBe('10:45');
		});

		it('la hora de fin inicial sigue la duración del último bloque creado', () => {
			store.formStore.rememberDuration('11:40', '12:25');
			facade.openNewDialog();
			expect(store.formStore.formData().horaFin).toBe('07:45');

			facade.openNewDialogWithContext({ dia: 2, hora: '09:00', salonId: 37 });
			expect(store.formStore.formData().horaFin).toBe('09:45');
		});

		it('al elegir día y salón propone el hueco que sigue al último bloque', () => {
			facade.openNewDialog(37);
			facade.updateForm({ diaSemana: 1 });
			expect(store.formStore.formData()).toMatchObject({ horaInicio: '09:30', horaFin: '10:30' });
		});

		it('no pisa horas que el admin ya eligió a mano', () => {
			facade.openNewDialog(37);
			facade.updateForm({ horaInicio: '13:00' });
			facade.updateForm({ diaSemana: 1 });
			expect(store.formStore.formData()).toMatchObject({ horaInicio: '13:00', horaFin: '14:00' });
		});

		it('no pisa la hora de la celda vacía desde la que se creó', () => {
			facade.openNewDialogWithContext({ dia: 2, hora: '11:00', salonId: 37 });
			facade.updateForm({ diaSemana: 1 });
			expect(store.formStore.formData().horaInicio).toBe('11:00');
		});

		it('al editar no propone horas nuevas al cambiar de día', () => {
			facade.openEditDialog(1);
			facade.updateForm({ diaSemana: 1 });
			expect(store.formStore.formData()).toMatchObject({ horaInicio: '08:00', horaFin: '09:30' });
		});
	});
});
