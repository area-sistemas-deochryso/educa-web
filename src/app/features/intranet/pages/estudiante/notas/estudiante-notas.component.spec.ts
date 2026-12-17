import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EstudianteNotasFacade } from './services/estudiante-notas.facade';
import { EstudianteNotasComponent } from './estudiante-notas.component';

describe('EstudianteNotasComponent', () => {
	const vm = signal<Record<string, unknown>>({});
	const facade = { vm, loadNotas: vi.fn(), selectCurso: vi.fn() };

	function render(state: Record<string, unknown>): HTMLElement {
		vm.set({ loading: false, error: null, isEmpty: false, cursos: [], cursoOptions: [], selectedCurso: null, selectedCursoIndex: 0, ...state });
		TestBed.overrideComponent(EstudianteNotasComponent, { set: { imports: [], schemas: [NO_ERRORS_SCHEMA] } });
		const fixture = TestBed.createComponent(EstudianteNotasComponent);
		fixture.detectChanges();
		return fixture.nativeElement as HTMLElement;
	}

	beforeEach(() => {
		vi.clearAllMocks();
		TestBed.configureTestingModule({ providers: [{ provide: EstudianteNotasFacade, useValue: facade }] });
	});

	it('un fallo de carga muestra el error con reintento, no el estado vacío', () => {
		const root = render({ error: 'No se pudieron cargar las notas', isEmpty: true });

		expect(root.querySelector('edu-state-block[kind="error"]')).not.toBeNull();
		expect(root.querySelector('app-empty-state')).toBeNull();
	});

	it('el reintento vuelve a pedir las notas', () => {
		const root = render({ error: 'x' });
		facade.loadNotas.mockClear();

		root.querySelector('edu-state-block')?.dispatchEvent(new CustomEvent('retry'));

		expect(facade.loadNotas).not.toHaveBeenCalledTimes(0);
	});

	it('sin notas y sin error muestra el vacío', () => {
		const root = render({ isEmpty: true });

		expect(root.querySelector('app-empty-state')).not.toBeNull();
		expect(root.querySelector('edu-state-block[kind="error"]')).toBeNull();
	});
});
