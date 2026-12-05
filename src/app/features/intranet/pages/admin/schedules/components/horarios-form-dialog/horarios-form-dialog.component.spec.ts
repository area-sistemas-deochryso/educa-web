// * Formulario de horarios (brief 1006): días múltiples al crear (C3) y texto del botón.
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import { SchedulesFormDialogComponent } from './horarios-form-dialog.component';
import type { HorarioFormData } from '../../models/horario.interface';

const formData = (overrides: Partial<HorarioFormData> = {}): HorarioFormData => ({
	diaSemana: null,
	diasExtra: [],
	asignarTodosEstudiantes: true,
	horaInicio: '07:00',
	horaFin: '08:00',
	salonId: 37,
	cursoId: null,
	profesorId: null,
	estudianteIds: null,
	...overrides,
});

describe('SchedulesFormDialogComponent — días (C3)', () => {
	let fixture: ComponentFixture<SchedulesFormDialogComponent>;
	let component: SchedulesFormDialogComponent;
	let emitted: Mock<(value: Partial<HorarioFormData>) => void>;

	beforeEach(() => {
		TestBed.overrideComponent(SchedulesFormDialogComponent, { set: { template: '' } });
		fixture = TestBed.createComponent(SchedulesFormDialogComponent);
		component = fixture.componentInstance;
		fixture.componentRef.setInput('visible', true);
		fixture.componentRef.setInput('isEditing', false);
		fixture.componentRef.setInput('salonesOptions', []);
		fixture.componentRef.setInput('formData', formData());
		emitted = vi.fn<(value: Partial<HorarioFormData>) => void>();
		component.fieldChange.subscribe(emitted);
	});

	it('el primer día marcado es `diaSemana` y el resto `diasExtra`, en orden de la semana', () => {
		component.onDiasChange([5, 1, 3]);
		expect(emitted).toHaveBeenCalledWith({ diaSemana: 1, diasExtra: [3, 5] });
	});

	it('sin días marcados limpia el día', () => {
		component.onDiasChange([]);
		expect(emitted).toHaveBeenCalledWith({ diaSemana: null, diasExtra: [] });
	});

	it('el botón dice cuántos horarios va a crear', () => {
		expect(component.saveLabel()).toBe('Crear');
		fixture.componentRef.setInput('formData', formData({ diaSemana: 1, diasExtra: [3, 5] }));
		expect(component.diasSeleccionados()).toEqual([1, 3, 5]);
		expect(component.saveLabel()).toBe('Crear 3 horarios');
		fixture.componentRef.setInput('isEditing', true);
		expect(component.saveLabel()).toBe('Actualizar');
	});
});
