import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TareasPendientesService } from '@intranet-shared/services';
import { EstudianteCursosFacade } from '../services/estudiante-cursos.facade';
import { EstudianteFacade } from '../services/estudiante.facade';
import { EstudianteCursosComponent } from './estudiante-cursos.component';

const horario = (id: number, cursoId: number, diaSemana: number, extra: Record<string, unknown> = {}) => ({
	id,
	cursoId,
	salonId: 1,
	cursoNombre: `Curso ${cursoId}`,
	salonDescripcion: '1.º A',
	diaSemana,
	diaSemanaDescripcion: '',
	horaInicio: '08:00',
	horaFin: '09:00',
	estado: true,
	profesorId: null,
	profesorNombreCompleto: null,
	cantidadEstudiantes: 20,
	...extra,
});

describe('EstudianteCursosComponent', () => {
	const vm = signal<Record<string, unknown>>({});
	const facade = { vm, loadHorarios: vi.fn() };
	const serverTime = vi.fn();
	const tareas = { loaded: signal(true), failed: signal(false), tareas: signal<unknown[]>([{}, {}]), nuevasIds: signal(new Set<number>()) };

	let lastFixture: ComponentFixture<EstudianteCursosComponent>;

	function render(state: Record<string, unknown>) {
		vm.set({ horarios: [], loading: false, error: null, ...state });
		const fixture = TestBed.createComponent(EstudianteCursosComponent);
		fixture.detectChanges();
		fixture.detectChanges();
		lastFixture = fixture;
		return fixture.nativeElement as HTMLElement;
	}
	const text = (el: Element) => el.textContent?.replace(/\s+/g, ' ').trim() ?? '';
	const buttons = (root: HTMLElement, label: string) => Array.from(root.querySelectorAll<HTMLElement>('button')).filter((b) => text(b).startsWith(label));

	beforeEach(() => {
		vi.clearAllMocks();
		// Lunes 2026-12-14 15:30 UTC = 10:30 en Lima.
		serverTime.mockReturnValue(of('2026-12-14T15:30:00Z'));
		tareas.loaded.set(true);
		tareas.failed.set(false);
		TestBed.configureTestingModule({
			providers: [
				provideRouter([]),
				{ provide: EstudianteCursosFacade, useValue: facade },
				{ provide: EstudianteFacade, useValue: { getServerTime: serverTime } },
				{ provide: TareasPendientesService, useValue: tareas },
			],
		});
	});

	it('un fallo de carga no se ve como «no tienes cursos»: muestra el error y reintenta', () => {
		const root = render({ error: 'Sin conexión' });

		expect(text(root)).toContain('No pudimos cargar tus cursos');
		expect(text(root)).not.toContain('No tienes cursos asignados');
		buttons(root, 'Reintentar')[0].click();

		expect(facade.loadHorarios).toHaveBeenCalledTimes(2);
	});

	it('sin cursos y sin error dice que no tiene cursos', () => {
		expect(text(render({}))).toContain('No tienes cursos asignados');
	});

	it('«Clases hoy» cuenta las franjas que el servidor marcó con momentoHoy', () => {
		const root = render({ horarios: [horario(1, 1, 1, { momentoHoy: 'en_curso' }), horario(2, 2, 3)] });

		const kpis = Array.from(root.querySelectorAll('.cursos__kpis li')).map((li) => [text(li.querySelector('strong') as Element), text(li.querySelector('span') as Element)]);
		expect(kpis).toEqual([['2', 'Cursos este año'], ['1', 'Clases hoy'], ['0', 'Tarea vencida'], ['2', 'Tareas por entregar']]);
	});

	it('«Tarea vencida» cuenta la marca vencida del servidor y el chip agrupa por curso', () => {
		tareas.tareas.set([
			{ tareaId: 1, cursoId: 1, horarioId: 1, vencida: true, fechaLimite: '2026-12-10T23:59:00' },
			{ tareaId: 2, cursoId: 1, horarioId: 1, vencida: false, fechaLimite: '2026-12-20T23:59:00' },
		]);
		const root = render({ horarios: [horario(1, 1, 1)] });

		expect(text(root.querySelectorAll('.cursos__kpis li')[2])).toMatch(/1\s*Tarea vencida/);
		expect(text(root)).toContain('2 tareas por entregar · la primera vence');
		tareas.tareas.set([{}, {}]);
	});

	it('«la primera vence» ignora las tareas vencidas', () => {
		tareas.tareas.set([
			{ tareaId: 1, cursoId: 1, horarioId: 1, vencida: true, fechaLimite: '2026-12-10T23:59:00' },
			{ tareaId: 2, cursoId: 1, horarioId: 1, vencida: false, fechaLimite: '2026-12-22T23:59:00' },
		]);
		const root = render({ horarios: [horario(1, 1, 1)] });

		const row = text(root.querySelector('.pair-card__tasks') as Element);
		expect(row).toContain('2 tareas por entregar · la primera vence');
		expect(row).toContain('22');
		expect(row).not.toContain('10');
		tareas.tareas.set([{}, {}]);
	});

	it('sin tareas vigentes no muestra «la primera vence»', () => {
		tareas.tareas.set([{ tareaId: 1, cursoId: 1, horarioId: 1, vencida: true, fechaLimite: '2026-12-10T23:59:00' }]);
		const root = render({ horarios: [horario(1, 1, 1)] });

		expect(text(root.querySelector('.pair-card__tasks') as Element)).toBe('1 tarea por entregar');
		tareas.tareas.set([{}, {}]);
	});

	it('si las tareas fallaron muestra «—», no 0', () => {
		tareas.failed.set(true);
		const root = render({ horarios: [horario(1, 1, 1)] });

		expect(text(root.querySelectorAll('.cursos__kpis li')[3])).toContain('—');
	});

	it('la tarjeta dice «En curso» con texto cuando el servidor lo marca', () => {
		const root = render({ horarios: [horario(1, 1, 1, { momentoHoy: 'en_curso' })] });

		expect(text(root)).toContain('En curso · 08:00 – 09:00');
	});

	it('«Hoy» sale del reloj del servidor (lunes en Lima), y el filtro por día deja solo los cursos de ese día', () => {
		const root = render({ horarios: [horario(1, 1, 1), horario(2, 2, 3)] });

		const lunes = buttons(root, 'Lun')[0];
		expect(text(lunes.querySelector('.cursos__hoy') as HTMLElement)).toBe('Hoy');
		expect(text(lunes.querySelector('.cursos__cuenta') as HTMLElement)).toBe('1');
		buttons(root, 'Mié')[0].click();
		lastFixture.detectChanges();

		const tarjetas = Array.from(root.querySelectorAll('app-curso-pair-card')).map(text);
		expect(tarjetas).toHaveLength(1);
		expect(tarjetas[0]).toContain('Curso 2');
	});

	it('un día sin clases dice que no hay clases, no deja la pantalla en blanco', () => {
		const root = render({ horarios: [horario(1, 1, 1)] });

		buttons(root, 'Vie')[0].click();
		lastFixture.detectChanges();

		expect(text(root)).toContain('Sin clases este día');
	});

	it('sin hora del servidor no marca «Hoy» por el reloj del navegador', () => {
		serverTime.mockReturnValue(throwError(() => new Error('x')));
		const root = render({ horarios: [horario(1, 1, 1)] });

		expect(root.querySelector('.cursos__dias .cursos__hoy')).toBeNull();
	});

	it('el horario semanal dibuja la línea de «ahora» con la hora del servidor', () => {
		const root = render({ horarios: [horario(1, 1, 1, { momentoHoy: 'en_curso' })] });

		buttons(root, 'Horario semanal')[0].click();
		lastFixture.detectChanges();

		expect(root.querySelector('.semana__ahora')).not.toBeNull();
		expect(text(root.querySelector('.semana__bloque') as HTMLElement)).toContain('En curso');
	});

	it('sin hora del servidor el horario semanal no inventa la línea de «ahora»', () => {
		serverTime.mockReturnValue(throwError(() => new Error('x')));
		const root = render({ horarios: [horario(1, 1, 1)] });

		buttons(root, 'Horario semanal')[0].click();
		lastFixture.detectChanges();

		expect(root.querySelector('.semana__ahora')).toBeNull();
	});
});
