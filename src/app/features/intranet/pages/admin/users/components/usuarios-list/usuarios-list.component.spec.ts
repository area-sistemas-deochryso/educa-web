// * Behavior tests for UsersListComponent — tabla, apertura por clic/teclado, selección y salón mostrado.
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import type { UsuarioLista } from '../../models';
import { UsersListComponent } from './usuarios-list.component';

const estudiante: UsuarioLista = {
	id: 1, dni: '11111111', nombres: 'Ana', apellidos: 'Ruiz', nombreCompleto: 'Ruiz Ana', rol: 'Estudiante',
	estado: true, fechaRegistro: '2025-01-01', salonNombre: '5to Primaria A', correoApoderado: 'p@test.com',
};
const profesor: UsuarioLista = {
	id: 2, dni: '22222222', nombres: 'Luis', apellidos: 'Gómez', nombreCompleto: 'Gómez Luis', rol: 'Profesor',
	estado: false, fechaRegistro: '2025-01-01', salonNombre: '1ro A', salonesNombres: ['1ro A', '2do B', '3ro C'],
};

describe('UsersListComponent', () => {
	let fixture: ComponentFixture<UsersListComponent>;
	let component: UsersListComponent;

	beforeEach(() => {
		TestBed.configureTestingModule({ imports: [UsersListComponent] });
		fixture = TestBed.createComponent(UsersListComponent);
		component = fixture.componentInstance;
		fixture.componentRef.setInput('usuarios', [estudiante, profesor]);
		fixture.componentRef.setInput('totalRecords', 2);
	});

	const rows = () => Array.from<HTMLTableRowElement>(fixture.nativeElement.querySelectorAll('tbody tr.user-row:not(.user-row--skeleton)'));

	it('renders one row per person', () => {
		fixture.detectChanges();
		expect(rows()).toHaveLength(2);
	});

	it('emits the person when its row is clicked', () => {
		fixture.detectChanges();
		let emitted: UsuarioLista | null = null;
		component.selectUsuario.subscribe((u) => (emitted = u));

		rows()[1].click();

		expect(emitted).toEqual(profesor);
	});

	it('highlights only the selected row', () => {
		fixture.componentRef.setInput('selectedKey', 'Estudiante:1');
		fixture.detectChanges();

		expect(rows()[0].getAttribute('aria-current')).toBe('true');
		expect(rows()[1].getAttribute('aria-current')).toBeNull();
	});

	it('opens a person with Enter on the focused row, but not from an inner control', () => {
		fixture.detectChanges();
		const emitted: UsuarioLista[] = [];
		component.selectUsuario.subscribe((u) => emitted.push(u));

		rows()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
		rows()[0].querySelector('td')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

		expect(emitted).toEqual([estudiante]);
		expect(rows()[0].getAttribute('tabindex')).toBe('0');
	});

	it('locks the row of a person with a save in flight', () => {
		fixture.componentRef.setInput('pendingSaveKeys', new Set(['Profesor:2']));
		fixture.detectChanges();
		let emitted = false;
		component.selectUsuario.subscribe(() => (emitted = true));

		rows()[1].click();

		expect(rows()[0].getAttribute('aria-disabled')).toBeNull();
		expect(rows()[1].getAttribute('aria-disabled')).toBe('true');
		expect(rows()[1].getAttribute('tabindex')).toBeNull();
		expect(emitted).toBe(false);
	});

	it('shows the guardian email for a student, a warning when it is missing, and the own email for the rest', () => {
		const sinCorreo = { ...estudiante, id: 3, correoApoderado: undefined };
		fixture.componentRef.setInput('usuarios', [estudiante, sinCorreo, { ...profesor, correo: 'luis@test.com' }]);
		fixture.detectChanges();

		const emails = rows().map((r) => (r.querySelector('.cell-email')?.textContent ?? '').trim());
		expect(emails).toEqual(['p@test.com', 'Sin correo', 'luis@test.com']);
	});

	it('shows skeleton rows instead of people on the first load', () => {
		fixture.componentRef.setInput('skeleton', true);
		fixture.detectChanges();

		expect(rows()).toHaveLength(0);
		expect(fixture.nativeElement.querySelectorAll('.user-row--skeleton').length).toBeGreaterThan(0);
	});

	it('shows an empty state when there are no results', () => {
		fixture.componentRef.setInput('usuarios', []);
		fixture.componentRef.setInput('totalRecords', 0);
		fixture.detectChanges();

		expect(fixture.nativeElement.textContent).toContain('No se encontraron personas');
	});

	it('labels a teacher with several salones as the first one plus the rest', () => {
		expect(component.salonLabel(profesor)).toBe('1ro A +2');
		expect(component.salonLabel(estudiante)).toBe('5to Primaria A');
	});

	it('converts the paginator event into a 1-based page request', () => {
		let page: { page: number; pageSize: number } | null = null;
		component.pageChange.subscribe((e) => (page = e));

		component.onPage({ first: 20, rows: 10, page: 2, pageCount: 5 });

		expect(page).toEqual({ page: 3, pageSize: 10 });
	});
});
