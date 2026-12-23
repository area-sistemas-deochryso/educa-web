// * Behavior tests for UsuarioModalComponent — contenedor modal del detalle (título, cierre y confirmación de cambios).
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { UserProfileService } from '@core/services';
import type { UsuarioDetalle } from '../../models';
import type { UsuarioFormData } from '../usuario-form/usuario-form.component';
import { UsuarioModalComponent } from './usuario-modal.component';

const persona: UsuarioDetalle = {
	id: 1, dni: '11111111', nombres: 'Ana', apellidos: 'Ruiz', nombreCompleto: 'Ruiz Ana', rol: 'Estudiante',
	estado: true, fechaRegistro: '2025-01-01', salonNombre: '5to A',
};

describe('UsuarioModalComponent', () => {
	let fixture: ComponentFixture<UsuarioModalComponent>;
	let component: UsuarioModalComponent;

	beforeEach(() => {
		TestBed.configureTestingModule({
			imports: [UsuarioModalComponent],
			providers: [{ provide: UserProfileService, useValue: { userRole: () => 'Director' } }],
		});
		fixture = TestBed.createComponent(UsuarioModalComponent);
		component = fixture.componentInstance;
		fixture.componentRef.setInput('isEditing', true);
		fixture.componentRef.setInput('formData', { nombres: 'Ana', apellidos: 'Ruiz', dni: '11111111', rol: 'Estudiante' } as UsuarioFormData);
		fixture.componentRef.setInput('errors', {});
		fixture.componentRef.setInput('isFormValid', true);
		fixture.componentRef.setInput('usuario', persona);
	});

	it('titles the modal with the person name, or «Nueva persona» for an empty alta', () => {
		expect(component.title()).toBe('Ruiz Ana');

		fixture.componentRef.setInput('usuario', null);
		fixture.componentRef.setInput('isEditing', false);
		fixture.componentRef.setInput('formData', {} as UsuarioFormData);

		expect(component.title()).toBe('Nueva persona');
	});

	it('shows the save bar only with changes when editing, and always for an alta', () => {
		expect(component.showSaveBar()).toBe(false);

		fixture.componentRef.setInput('dirty', true);
		expect(component.showSaveBar()).toBe(true);

		fixture.componentRef.setInput('dirty', false);
		fixture.componentRef.setInput('isEditing', false);
		expect(component.showSaveBar()).toBe(true);
	});

	it('asks before closing only while there are unsaved changes and no matrícula offer', () => {
		expect(component.confirmClose()).toBe(false);

		fixture.componentRef.setInput('dirty', true);
		expect(component.confirmClose()).toBe(true);

		fixture.componentRef.setInput('matriculaOferta', { estudianteId: 1, anio: 2026, nombre: 'Ana' });
		expect(component.confirmClose()).toBe(false);
	});

	it('emits closeModal only when the dialog reports it closed', () => {
		let closed = 0;
		component.closeModal.subscribe(() => closed++);

		component.onVisibleChange(true);
		component.onVisibleChange(false);

		expect(closed).toBe(1);
	});

	it('labels several salones as the first one plus the rest', () => {
		fixture.componentRef.setInput('usuario', { ...persona, salones: [{ salonNombre: '1ro A' }, { salonNombre: '2do B' }] } as unknown as UsuarioDetalle);

		expect(component.salonLabel()).toBe('1ro A +1');
	});
});
