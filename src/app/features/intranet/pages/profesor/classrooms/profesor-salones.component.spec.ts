// * Mis salones del profesor (P127 F14): error con reintento, vacío propio, tarjetas operables con teclado y detalle dentro de la página.
// #region Imports
import { Component, NO_ERRORS_SCHEMA, input, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';

import { CalificacionConfigService } from '@intranet-shared/services/calificacion-config';
import { SalonMensajeriaFacade } from '@features/intranet/pages/cross-role/mensajeria/services/mensajeria.facade';
import { ProfesorFacade } from '../services/profesor.facade';
import { GruposFacade } from './services/grupos.facade';
import { HealthPermissionsFacade } from './services/health-permissions.facade';
import { SalonEstudiantesDialogComponent } from './components/salon-estudiantes-dialog/salon-estudiantes-dialog.component';
import { TeacherClassroomsComponent } from './profesor-salones.component';
// #endregion

// #region Fixtures
@Component({ selector: 'app-salon-estudiantes-dialog', standalone: true, template: '<p data-test="detalle">detalle</p>' })
class DialogStubComponent {
	readonly embedded = input(false);
	readonly visible = input(false);
	readonly salon = input<unknown>(null);
}

const salon = (parcial: Record<string, unknown> = {}) => ({
	salonId: 9,
	salonDescripcion: '5to A',
	cantidadEstudiantes: 24,
	esTutor: true,
	cursos: [{ horarioId: 1, cursoId: 50, nombre: 'Matemática' }],
	estudiantes: [],
	...parcial,
});

interface Estado {
	salones?: ReturnType<typeof salon>[];
	loading?: boolean;
	error?: string | null;
	detalle?: boolean;
}

function montar(estado: Estado) {
	const facade = {
		vm: signal({
			salonesConEstudiantes: estado.salones ?? [],
			horarios: [],
			loading: estado.loading ?? false,
			error: estado.error ?? null,
			esVerano: false,
			salonDialogVisible: estado.detalle ?? false,
			cursosForSelectedSalon: [],
		}),
		loadData: vi.fn(),
		openSalonDialog: vi.fn(),
		closeSalonDialog: vi.fn(),
		setEsVerano: vi.fn(),
	};
	const gruposVm = signal({ grupos: [], estudiantesSinGrupo: [] });
	TestBed.configureTestingModule({
		providers: [
			provideRouter([]),
			{ provide: ProfesorFacade, useValue: facade },
			{ provide: GruposFacade, useValue: { vm: gruposVm, resetGrupos: vi.fn(), loadGruposForHorario: vi.fn() } },
			{ provide: HealthPermissionsFacade, useValue: { vm: signal({}) } },
			{ provide: SalonMensajeriaFacade, useValue: { reset: vi.fn() } },
			{ provide: CalificacionConfigService, useValue: {} },
		],
	});
	TestBed.overrideComponent(TeacherClassroomsComponent, {
		remove: { imports: [SalonEstudiantesDialogComponent] },
		add: { imports: [DialogStubComponent], schemas: [NO_ERRORS_SCHEMA] },
	});
	const fixture = TestBed.createComponent(TeacherClassroomsComponent);
	fixture.detectChanges();
	return { fixture, el: fixture.nativeElement as HTMLElement, facade };
}
// #endregion

describe('TeacherClassroomsComponent', () => {
	it('shows loading while the classrooms load', () => {
		const { el } = montar({ loading: true });
		expect(el.querySelector('[data-kind="loading"]')).not.toBeNull();
	});

	it('shows an error with retry, not the empty state, when the load fails', () => {
		const { el, facade } = montar({ error: 'falló' });
		expect(el.querySelector('[data-kind="error"]')).not.toBeNull();
		expect(el.querySelector('[data-kind="empty"]')).toBeNull();

		(el.querySelector('[data-kind="error"] button') as HTMLButtonElement).click();
		expect(facade.loadData).toHaveBeenCalledTimes(2);
	});

	it('shows its own empty state without classrooms, keeping the period toggle', () => {
		const { el } = montar({ salones: [] });
		expect(el.querySelector('[data-kind="empty"]')).not.toBeNull();
		expect(el.querySelector('app-period-toggle')).not.toBeNull();
	});

	it('opens a classroom from a real button, reachable with the keyboard', () => {
		const { el, facade } = montar({ salones: [salon()] });
		const abrir = el.querySelector('.salon-card__abrir') as HTMLButtonElement;
		expect(abrir.tagName).toBe('BUTTON');
		abrir.click();
		expect(facade.openSalonDialog).toHaveBeenCalledTimes(1);
	});

	it('opens the course content from its own button without opening the classroom', () => {
		const { el, facade } = montar({ salones: [salon()] });
		const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
		(el.querySelector('.salon-card__curso') as HTMLButtonElement).click();
		expect(navigate).toHaveBeenCalledTimes(1);
		expect(facade.openSalonDialog).not.toHaveBeenCalled();
	});

	it('replaces the list with the detail inside the page when a classroom is open', () => {
		const { el } = montar({ salones: [salon()], detalle: true });
		expect(el.querySelector('.salon-grid')).toBeNull();
		expect(el.querySelector('[data-test="detalle"]')).not.toBeNull();
	});

	describe('iniciales', () => {
		const iniciales = (descripcion: string, seccion: string) => {
			const { fixture } = montar({ salones: [] });
			const comp = fixture.componentInstance as unknown as { iniciales(s: unknown): string };
			return comp.iniciales({ salonDescripcion: descripcion, seccion });
		};

		it('joins the numeric grade with the section', () => {
			expect(iniciales('3ro Secundaria', 'a')).toBe('3A');
		});

		it('falls back to the first letter when the grade has no digit', () => {
			expect(iniciales(' Inicial', 'b')).toBe('IB');
		});
	});
});
