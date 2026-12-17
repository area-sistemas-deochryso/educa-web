import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { StudentClassroomsFacade } from './services/estudiante-salones.facade';
import { StudentClassroomsComponent } from './estudiante-salones.component';

const salon = { salonId: 7, salonDescripcion: '1.º A', seccion: 'A', cantidadEstudiantes: 20, cursos: [{ cursoId: 1, cursoNombre: 'Matemática', horarioId: 11 }] };

describe('StudentClassroomsComponent', () => {
	const vm = signal<Record<string, unknown>>({});
	const facade = {
		vm,
		loadData: vi.fn(),
		setEsVerano: vi.fn(),
		openDialog: vi.fn(),
		closeDialog: vi.fn(),
	};

	function render(state: Record<string, unknown>) {
		vm.set({ loading: false, error: null, isEmpty: false, esVerano: false, salones: [], selectedSalon: null, ...state });
		TestBed.overrideComponent(StudentClassroomsComponent, { set: { imports: [], schemas: [NO_ERRORS_SCHEMA] } });
		const fixture = TestBed.createComponent(StudentClassroomsComponent);
		fixture.detectChanges();
		fixture.detectChanges();
		return fixture.nativeElement as HTMLElement;
	}

	beforeEach(() => {
		vi.clearAllMocks();
		TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: StudentClassroomsFacade, useValue: facade }] });
	});

	it('un fallo de carga no se ve como «no tienes salones»', () => {
		const root = render({ error: 'No se pudieron cargar los salones', isEmpty: true });

		expect(root.querySelector('edu-state-block[kind="error"]')).not.toBeNull();
		expect(root.querySelector('edu-state-block[kind="empty"]')).toBeNull();
	});

	it('sin salones y sin error dice que no tiene salones', () => {
		const root = render({ isEmpty: true });

		expect(root.querySelector('edu-state-block[kind="empty"]')).not.toBeNull();
	});

	it('Verano sin salón muestra el vacío de verano, no una pantalla en blanco', () => {
		const root = render({ esVerano: true, salones: [] });

		expect(root.querySelector('edu-state-block')?.getAttribute('title')).toBe('Sin salón de verano');
	});

	it('abre solo el primer salón del periodo cuando no hay elección', () => {
		render({ salones: [salon] });

		expect(facade.openDialog).toHaveBeenCalledExactlyOnceWith(7);
	});

	it('no reabre nada si el salón elegido sigue en el periodo', () => {
		render({ salones: [salon], selectedSalon: salon });

		expect(facade.openDialog).not.toHaveBeenCalled();
	});

	it('al cambiar a un periodo sin salones cierra el que estaba abierto', () => {
		render({ salones: [], selectedSalon: salon });

		expect(facade.closeDialog).toHaveBeenCalled();
	});
});
