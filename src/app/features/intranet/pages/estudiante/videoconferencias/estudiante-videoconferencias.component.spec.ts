import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { VideoconferenciasFacade } from '@features/intranet/pages/cross-role/videoconferencias/services/videoconferencias.facade';
import type { VideoconferenciaItem } from '@features/intranet/pages/cross-role/videoconferencias/services/videoconferencias.models';
import { PrejoinMediaService } from './services/prejoin-media.service';
import { EstudianteVideoconferenciasComponent } from './estudiante-videoconferencias.component';

function sala(over: Partial<VideoconferenciaItem>): VideoconferenciaItem {
	return {
		horarioId: 1, cursoId: 1, cursoNombre: 'Matemática', salonDescripcion: '1A', diaSemana: 1, diaSemanaDescripcion: 'Lunes',
		horaInicio: '08:00', horaFin: '09:00', profesorNombreCompleto: 'Profesor Uno', cantidadEstudiantes: 10, habilitada: false,
		aperturaFueraDeHorario: false, aperturaDesde: null, aperturaHasta: null, momentoHoy: null, salaAbierta: false, ...over,
	};
}

describe('EstudianteVideoconferenciasComponent', () => {
	const vm = signal<Record<string, unknown>>({});
	const facade = {
		vm,
		loadCursos: vi.fn(),
		refreshCursos: vi.fn(),
		enterSala: vi.fn(),
		getRoomName: vi.fn().mockReturnValue('sala'),
	};
	const medios = { solicitar: vi.fn() };

	const text = (el: Element) => el.textContent?.replace(/\s+/g, ' ').trim() ?? '';
	const buttons = (root: HTMLElement, label: string) => Array.from(root.querySelectorAll<HTMLElement>('button')).filter((b) => text(b).startsWith(label));

	function render(state: Record<string, unknown>) {
		vm.set({ items: [], loading: false, error: null, isEmpty: false, activeSala: null, exceptionToken: null, inSala: false, ...state });
		const fixture = TestBed.createComponent(EstudianteVideoconferenciasComponent);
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
				{ provide: PrejoinMediaService, useValue: medios },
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

	it('sin horarios y sin error dice que no tiene clases', () => {
		expect(text(render({ isEmpty: true }))).toContain('Aún no tienes clases asignadas');
	});

	it('una sala que el profesor no abrió no ofrece «Unirme» y dice el motivo con texto', () => {
		const root = render({ items: [sala({ horarioId: 1, momentoHoy: 'en_curso', habilitada: false })] });

		expect(buttons(root, 'Unirme')).toHaveLength(0);
		expect(text(root)).toContain('Esperando al profesor');
		expect(text(root)).toContain('tu profesor aún no abre la sala');
	});

	it('una clase de otro día tampoco ofrece «Unirme»', () => {
		const root = render({ items: [sala({ momentoHoy: null })] });

		expect(buttons(root, 'Unirme')).toHaveLength(0);
		expect(text(root)).toContain('Próxima clase');
	});

	it('«Unirme» abre la pantalla previa y todavía no entra a la sala', () => {
		const root = render({ items: [sala({ momentoHoy: 'en_curso', salaAbierta: true, habilitada: true })] });

		buttons(root, 'Unirme a la sala')[0].click();

		expect(facade.enterSala).not.toHaveBeenCalled();
	});

	it('entra a la sala solo desde la pantalla previa, con lo apagado si no se activó nada', () => {
		const item = sala({ momentoHoy: 'en_curso', salaAbierta: true, habilitada: true });
		const fixture = TestBed.createComponent(EstudianteVideoconferenciasComponent);
		vm.set({ items: [item], loading: false, error: null, isEmpty: false, activeSala: null, exceptionToken: null, inSala: false });
		fixture.detectChanges();
		const root = fixture.nativeElement as HTMLElement;

		buttons(root, 'Unirme a la sala')[0].click();
		fixture.detectChanges();
		expect(text(root)).toContain('Antes de entrar');

		buttons(root, 'Entrar a la sala')[0].click();

		expect(facade.enterSala).toHaveBeenCalledWith(item);
	});

	it('cancelar la pantalla previa no entra a la sala', () => {
		const fixture = TestBed.createComponent(EstudianteVideoconferenciasComponent);
		vm.set({ items: [sala({ salaAbierta: true })], loading: false, error: null, isEmpty: false, activeSala: null, exceptionToken: null, inSala: false });
		fixture.detectChanges();
		const root = fixture.nativeElement as HTMLElement;

		buttons(root, 'Unirme a la sala')[0].click();
		fixture.detectChanges();
		buttons(root, 'Cancelar')[0].click();
		fixture.detectChanges();

		expect(text(root)).not.toContain('Antes de entrar');
		expect(facade.enterSala).not.toHaveBeenCalled();
	});
});
