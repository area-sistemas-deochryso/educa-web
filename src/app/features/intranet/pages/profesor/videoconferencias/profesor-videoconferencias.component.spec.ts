import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ErrorHandlerService } from '@core/services';
import { VideoconferenciasFacade } from '@features/intranet/pages/cross-role/videoconferencias/services/videoconferencias.facade';
import type { VideoconferenciaItem } from '@features/intranet/pages/cross-role/videoconferencias/services/videoconferencias.models';
import { ProfesorVideoconferenciasComponent } from './profesor-videoconferencias.component';

function sala(over: Partial<VideoconferenciaItem>): VideoconferenciaItem {
	return {
		horarioId: 1, cursoId: 1, cursoNombre: 'Matemática', salonDescripcion: '1A', diaSemana: 1, diaSemanaDescripcion: 'Lunes',
		horaInicio: '08:00', horaFin: '09:00', profesorNombreCompleto: 'Profesor Uno', cantidadEstudiantes: 10, habilitada: false,
		aperturaFueraDeHorario: false, aperturaDesde: null, aperturaHasta: null, momentoHoy: null, salaAbierta: false, ...over,
	};
}

describe('ProfesorVideoconferenciasComponent', () => {
	const vm = signal<Record<string, unknown>>({});
	const facade = {
		vm,
		loadCursos: vi.fn(),
		refreshCursos: vi.fn(),
		enterSala: vi.fn(),
		getRoomName: vi.fn().mockReturnValue('sala'),
	};

	const text = (el: Element) => el.textContent?.replace(/\s+/g, ' ').trim() ?? '';
	const buttons = (root: HTMLElement, label: string) => Array.from(root.querySelectorAll<HTMLElement>('button')).filter((b) => text(b).startsWith(label));

	function render(state: Record<string, unknown>) {
		vm.set({ items: [], loading: false, error: null, isEmpty: false, activeSala: null, exceptionToken: null, inSala: false, ...state });
		const fixture = TestBed.createComponent(ProfesorVideoconferenciasComponent);
		fixture.detectChanges();
		fixture.detectChanges();
		return fixture.nativeElement as HTMLElement;
	}

	beforeEach(() => {
		vi.clearAllMocks();
		TestBed.configureTestingModule({
			providers: [
				provideRouter([]),
				{ provide: VideoconferenciasFacade, useValue: facade },
				{ provide: ErrorHandlerService, useValue: { showError: vi.fn() } },
			],
		});
	});

	it('carga en modo estricto para que un fallo no se vea como vacío', () => {
		render({});
		expect(facade.loadCursos).toHaveBeenCalledWith({ strict: true });
	});

	it('un fallo de carga muestra el error con reintento, no el estado vacío', () => {
		const root = render({ error: 'Sin conexión', isEmpty: true });

		expect(text(root)).toContain('No pudimos cargar tus videoconferencias');
		expect(text(root)).not.toContain('Aún no tienes clases asignadas');
		buttons(root, 'Reintentar')[0].click();
		expect(facade.loadCursos).toHaveBeenCalledTimes(2);
	});

	it('sin horarios dice que no hay clases asignadas', () => {
		expect(text(render({ isEmpty: true }))).toContain('Aún no tienes clases asignadas');
	});

	it('la clase en curso según el servidor ofrece «Unirse» y entra a la sala', () => {
		const enCurso = sala({ momentoHoy: 'en_curso' });
		const root = render({ items: [enCurso] });

		expect(text(root)).toContain('Disponible ahora');
		buttons(root, 'Unirse')[0].click();
		expect(facade.enterSala).toHaveBeenCalledWith(enCurso);
	});

	it('una clase de otro día no ofrece unirse: ofrece entrar fuera de horario', () => {
		const root = render({ items: [sala({ momentoHoy: null })] });

		expect(buttons(root, 'Unirse')).toHaveLength(0);
		expect(buttons(root, 'Entrar fuera de horario')).toHaveLength(1);
	});

	it('el estado de apertura a estudiantes se dice con texto, no solo con el interruptor', () => {
		const abierta = text(render({ items: [sala({ habilitada: true })] }));
		expect(abierta).toContain('Sala abierta para estudiantes');
	});

	it('por defecto muestra el día de hoy y deja ver otro día', () => {
		const hoy = sala({ horarioId: 1, cursoNombre: 'Álgebra', momentoHoy: 'en_curso' });
		const otro = sala({ horarioId: 2, cursoNombre: 'Historia', diaSemana: 2, momentoHoy: null });
		vm.set({ items: [hoy, otro], loading: false, error: null, isEmpty: false, activeSala: null, exceptionToken: null, inSala: false });
		const fixture = TestBed.createComponent(ProfesorVideoconferenciasComponent);
		fixture.detectChanges();
		const root = fixture.nativeElement as HTMLElement;

		expect(text(root)).toContain('Álgebra');
		expect(text(root)).not.toContain('Historia');
		expect(buttons(root, 'Lun')).toHaveLength(1);

		buttons(root, 'Mar')[0].click();
		fixture.detectChanges();
		expect(text(root)).toContain('Historia');
	});

	it('muestra el subtítulo de la página y el texto de espera del servidor', () => {
		const root = render({ items: [sala({ momentoHoy: 'proxima', minutosParaInicio: 80, gradoSeccionDescripcion: '3ro Secundaria A', anio: 2026 })] });

		expect(text(root)).toContain('Abre la sala a tus estudiantes y entra a tu clase');
		expect(text(root)).toContain('Próxima · en 1 h 20 min');
	});

	it('marca el día de hoy con diaActual aunque hoy no haya clases', () => {
		const root = render({ items: [sala({ diaSemana: 2, diaActual: 4 })] });

		expect(text(buttons(root, 'Jue')[0])).toContain('Hoy');
	});

	describe('tarjeta principal', () => {
		const ahora = new Date();
		const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
		const dia = ahora.getDay() === 0 ? 7 : ahora.getDay();

		it('no aparece si ninguna sala permite entrar', () => {
			const root = render({ items: [sala({ momentoHoy: null })] });
			expect(root.querySelector('app-sala-profesor-hero')).toBeNull();
		});

		it('aparece con la clase en curso, «Unirse a la sala» entra y dice Sala abierta para estudiantes', () => {
			const enCurso = sala({ momentoHoy: 'en_curso', habilitada: true });
			const root = render({ items: [enCurso] });
			const hero = root.querySelector('app-sala-profesor-hero') as HTMLElement;

			expect(hero).not.toBeNull();
			expect(text(hero)).toContain('Sala abierta para estudiantes');
			buttons(hero, 'Unirse a la sala')[0].click();
			expect(facade.enterSala).toHaveBeenCalledWith(enCurso);
		});

		it('dice «Sala cerrada para estudiantes» cuando la sala no está habilitada', () => {
			const root = render({ items: [sala({ momentoHoy: 'en_curso', habilitada: false })] });
			expect(text(root.querySelector('app-sala-profesor-hero') as HTMLElement)).toContain('Sala cerrada para estudiantes');
		});

		it('la gracia de ±15 min lo hace aparecer y la fila dice «Disponible ahora» con «Unirse»', () => {
			const inicio = new Date(ahora.getTime() + 5 * 60_000);
			const fin = new Date(ahora.getTime() + 65 * 60_000);
			const proxima = sala({ diaSemana: dia, horaInicio: hhmm(inicio), horaFin: hhmm(fin), momentoHoy: 'proxima', minutosParaInicio: 5 });
			const root = render({ items: [proxima] });
			const fila = root.querySelector('app-sala-profesor-card') as HTMLElement;

			expect(root.querySelector('app-sala-profesor-hero')).not.toBeNull();
			expect(text(fila)).toContain('Disponible ahora');
			expect(buttons(fila, 'Unirse')).toHaveLength(1);
		});
	});
});
