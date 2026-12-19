import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SalonMensajeriaFacade } from '@features/intranet/pages/cross-role/mensajeria/services/mensajeria.facade';
import { GruposFacade } from '../classrooms/services/grupos.facade';
import { ProfesorFacade } from '../services/profesor.facade';
import { ProfesorForoComponent } from './profesor-foro.component';

const SALON = { salonId: 7, salonDescripcion: '3ro A', cursos: [{ nombre: 'Matemática', horarioId: 1, cursoId: 2 }], estudiantes: [] };

describe('ProfesorForoComponent', () => {
	const vm = signal<{ loading: boolean; error: string | null; horarios: unknown[]; salonesConEstudiantes: unknown[] }>({
		loading: false,
		error: null,
		horarios: [],
		salonesConEstudiantes: [],
	});
	const facade = { vm, loadData: vi.fn() };
	const gruposFacade = { vm: signal({ grupos: [] }), loadGruposForHorario: vi.fn(), resetGrupos: vi.fn() };
	const mensajeriaFacade = { reset: vi.fn() };

	function create() {
		const fixture = TestBed.createComponent(ProfesorForoComponent);
		fixture.detectChanges();
		return fixture;
	}

	const bloque = (f: ReturnType<typeof create>, kind: string) => f.nativeElement.querySelector(`edu-state-block[kind="${kind}"]`);

	beforeEach(() => {
		vi.clearAllMocks();
		vm.set({ loading: false, error: null, horarios: [], salonesConEstudiantes: [] });
		TestBed.configureTestingModule({
			providers: [
				{ provide: ProfesorFacade, useValue: facade },
				{ provide: GruposFacade, useValue: gruposFacade },
				{ provide: SalonMensajeriaFacade, useValue: mensajeriaFacade },
			],
		});
		TestBed.overrideComponent(ProfesorForoComponent, { set: { imports: [], schemas: [NO_ERRORS_SCHEMA] } });
	});

	it('shows loading while the classrooms load', () => {
		vm.update((v) => ({ ...v, loading: true }));
		expect(bloque(create(), 'loading')).not.toBeNull();
	});

	it('shows an error with retry, not the empty state, when the load failed', () => {
		vm.update((v) => ({ ...v, error: 'boom' }));
		const fixture = create();

		expect(bloque(fixture, 'error')).not.toBeNull();
		expect(bloque(fixture, 'empty')).toBeNull();
		fixture.debugElement.query((d) => d.nativeElement.matches?.('edu-state-block[kind="error"]')).triggerEventHandler('retry');
		expect(facade.loadData).toHaveBeenCalledTimes(2); // ngOnInit (sin horarios) + reintento
	});

	it('says in text that there are no classrooms', () => {
		const fixture = create();
		expect(bloque(fixture, 'empty').getAttribute('title')).toBe('No tienes salones asignados');
	});

	it('lists the classrooms and selects the first one when there are classrooms', () => {
		vm.update((v) => ({ ...v, horarios: [{}], salonesConEstudiantes: [SALON] }));
		const fixture = create();

		expect(fixture.nativeElement.querySelectorAll('[data-testid="foro-salones"] button').length).toBe(1);
		expect(fixture.nativeElement.querySelector('[data-testid="foro-salon-resumen"]').textContent).toContain('3ro A');
		expect(bloque(fixture, 'error')).toBeNull();
	});

	it('shows the classroom summary from server figures once a classroom is chosen', () => {
		vm.update((v) => ({ ...v, horarios: [{}], salonesConEstudiantes: [{ ...SALON, anio: 2026, cantidadEstudiantes: 28 }] }));
		const fixture = create();
		fixture.componentInstance.selectedSalonId.set(7);
		fixture.detectChanges();

		expect(fixture.nativeElement.querySelector('[data-testid="foro-salon-resumen"]').textContent).toContain('3ro A · 2026 · 28 estudiantes');
	});
});
