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

	it('la clase en curso según el servidor ofrece «Unirme a la sala» y entra a la sala', () => {
		const enCurso = sala({ momentoHoy: 'en_curso' });
		const root = render({ items: [enCurso] });

		expect(text(root)).toContain('Clase en curso');
		buttons(root, 'Unirme a la sala')[0].click();
		expect(facade.enterSala).toHaveBeenCalledWith(enCurso);
	});

	it('una clase de otro día no ofrece unirse: ofrece entrar fuera de horario', () => {
		const root = render({ items: [sala({ momentoHoy: null })] });

		expect(buttons(root, 'Unirme a la sala')).toHaveLength(0);
		expect(buttons(root, 'Entrar fuera de horario')).toHaveLength(1);
	});

	it('el estado de apertura a estudiantes se dice con texto, no solo con el interruptor', () => {
		const abierta = text(render({ items: [sala({ habilitada: true })] }));
		expect(abierta).toContain('Abierta para estudiantes');
	});

	it('por defecto muestra «Hoy» si hay clases hoy y deja ver toda la semana', () => {
		const hoy = sala({ horarioId: 1, cursoNombre: 'Álgebra', momentoHoy: 'en_curso' });
		const otro = sala({ horarioId: 2, cursoNombre: 'Historia', momentoHoy: null });
		vm.set({ items: [hoy, otro], loading: false, error: null, isEmpty: false, activeSala: null, exceptionToken: null, inSala: false });
		const fixture = TestBed.createComponent(ProfesorVideoconferenciasComponent);
		fixture.detectChanges();
		const root = fixture.nativeElement as HTMLElement;

		expect(text(root)).toContain('Álgebra');
		expect(text(root)).not.toContain('Historia');
		expect(text(root)).toContain('Hoy (1)');
		expect(text(root)).toContain('Toda la semana (2)');

		buttons(root, 'Toda la semana')[0].click();
		fixture.detectChanges();
		expect(text(root)).toContain('Historia');
	});
});
