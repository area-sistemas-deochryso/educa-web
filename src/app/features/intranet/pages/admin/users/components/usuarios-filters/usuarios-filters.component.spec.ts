// * Behavior tests for UsersFiltersComponent — chips con conteo y cargos del personal.
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import type { UsuariosEstadisticas } from '../../models';
import { UsersFiltersComponent } from './usuarios-filters.component';

const stats: UsuariosEstadisticas = {
	totalUsuarios: 300, totalDirectores: 1, totalAsistentesAdministrativos: 2, totalPromotores: 1,
	totalCoordinadoresAcademicos: 3, totalProfesores: 20, totalApoderados: 0, totalEstudiantes: 270,
	usuariosActivos: 290, usuariosInactivos: 10,
};

describe('UsersFiltersComponent', () => {
	let fixture: ComponentFixture<UsersFiltersComponent>;
	let component: UsersFiltersComponent;

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [UsersFiltersComponent] });
		fixture = TestBed.createComponent(UsersFiltersComponent);
		component = fixture.componentInstance;
		fixture.componentRef.setInput('estadisticas', stats);
		fixture.componentRef.setInput('searchTerm', '');
		fixture.componentRef.setInput('filterEstado', null);
		fixture.componentRef.setInput('filterSalonId', null);
		fixture.componentRef.setInput('salones', []);
	});

	it('counts each type of person, with Personal summing the four cargos', () => {
		fixture.detectChanges();

		const counts = Object.fromEntries(component.tabChips().map((c) => [c.label, c.count]));
		expect(counts).toEqual({ Todos: 300, Estudiantes: 270, Profesores: 20, Personal: 7 });
	});

	it('marks the active type and emits null for «Todos»', () => {
		fixture.componentRef.setInput('activeTab', 'profesores');
		fixture.detectChanges();
		let emitted: unknown = 'sin-emitir';
		component.tabChange.subscribe((t) => (emitted = t));

		expect(component.tabChips().find((c) => c.active)?.label).toBe('Profesores');
		component.onTabClick('todos');

		expect(emitted).toBeNull();
	});

	it('shows the cargo chips only inside Personal', () => {
		fixture.detectChanges();
		expect(fixture.nativeElement.querySelector('[aria-label="Cargo del personal"]')).toBeNull();

		fixture.componentRef.setInput('activeTab', 'admin');
		fixture.detectChanges();

		expect(fixture.nativeElement.querySelector('[aria-label="Cargo del personal"]')).not.toBeNull();
		expect(component.cargoChips()[0]).toMatchObject({ label: 'Todo el personal', active: true });
	});

	it('hides the salon filter for Personal and shows the contact filter only for students', () => {
		fixture.componentRef.setInput('activeTab', 'admin');
		expect(component.showSalonFilter()).toBe(false);
		expect(component.showContactFilter()).toBe(false);

		fixture.componentRef.setInput('activeTab', 'estudiantes');
		expect(component.showSalonFilter()).toBe(true);
		expect(component.showContactFilter()).toBe(true);
	});

	it('translates the estado chips into true / false / null', () => {
		const emitted: (boolean | null)[] = [];
		component.estadoChange.subscribe((v) => emitted.push(v));

		component.onEstadoClick('activos');
		component.onEstadoClick('inactivos');
		component.onEstadoClick('todos');

		expect(emitted).toEqual([true, false, null]);
	});
});
