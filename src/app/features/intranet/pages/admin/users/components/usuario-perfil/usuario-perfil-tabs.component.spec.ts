// * Behavior tests for UsuarioPerfilTabsComponent — pestañas progresivas según la persona.
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import type { UsuarioDetalle } from '../../models';
import { UsuarioPerfilTabsComponent } from './usuario-perfil-tabs.component';

const base: UsuarioDetalle = {
	id: 1, dni: '11111111', nombres: 'Ana', apellidos: 'Ruiz', nombreCompleto: 'Ruiz Ana', rol: 'Estudiante',
	estado: true, fechaRegistro: '2025-01-01',
};

describe('UsuarioPerfilTabsComponent', () => {
	let fixture: ComponentFixture<UsuarioPerfilTabsComponent>;
	let component: UsuarioPerfilTabsComponent;

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [UsuarioPerfilTabsComponent] });
		fixture = TestBed.createComponent(UsuarioPerfilTabsComponent);
		component = fixture.componentInstance;
	});

	const labels = () => component.tabs().map((t) => t.label);

	it('shows only «Datos» (and no tab bar) for a new person', () => {
		fixture.detectChanges();

		expect(labels()).toEqual(['Datos']);
		expect(fixture.nativeElement.querySelector('[role="tablist"]')).toBeNull();
	});

	it('adds «Familia» to a new person only when the chosen role is Estudiante', () => {
		fixture.componentRef.setInput('altaRol', 'Estudiante');
		fixture.detectChanges();
		expect(labels()).toEqual(['Datos', 'Familia']);

		fixture.componentRef.setInput('altaRol', 'Profesor');
		fixture.detectChanges();
		expect(labels()).toEqual(['Datos']);
	});

	it('shows Resumen, Datos and Familia for a student', () => {
		fixture.componentRef.setInput('usuario', base);
		fixture.detectChanges();

		expect(labels()).toEqual(['Resumen', 'Datos', 'Familia']);
	});

	it('hides Familia for other roles', () => {
		fixture.componentRef.setInput('usuario', { ...base, rol: 'Profesor' });
		fixture.detectChanges();

		expect(labels()).toEqual(['Resumen', 'Datos']);
	});

	it('falls back to «Datos» when the requested tab does not exist for this person', () => {
		fixture.componentRef.setInput('usuario', { ...base, rol: 'Profesor' });
		fixture.componentRef.setInput('activeTab', 'familia');
		fixture.detectChanges();

		expect(component.current()).toBe('datos');
	});

	it('changes the visible panel when a tab is clicked', () => {
		fixture.componentRef.setInput('usuario', base);
		fixture.detectChanges();

		const tabs = Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('[role="tab"]'));
		tabs[0].click();
		fixture.detectChanges();

		expect(component.current()).toBe('resumen');
		expect(tabs[0].getAttribute('aria-selected')).toBe('true');
		expect(fixture.nativeElement.querySelector('#perfil-panel-datos').classList).toContain('perfil-panel--hidden');
	});
});
