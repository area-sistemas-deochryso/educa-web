// * Mis cursos del profesor (P127 F14): un fallo de carga es error con reintento, no «sin cursos»; las cifras y el HOY salen de los horarios.
// #region Imports
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';

import { ErrorHandlerService } from '@core/services';
import { ThemeService } from '@core/services/theme';
import type { HorarioProfesorDto } from '../models';
import { ProfesorFacade } from '../services/profesor.facade';
import { ProfesorCursosComponent } from './profesor-cursos.component';
// #endregion

// #region Fixtures
const clase = (parcial: Partial<HorarioProfesorDto> = {}): HorarioProfesorDto =>
	({
		id: 1,
		diaSemana: 1,
		diaSemanaDescripcion: 'Lunes',
		horaInicio: '08:00',
		horaFin: '09:30',
		cursoId: 50,
		salonId: 9,
		cursoNombre: 'Matemática',
		salonDescripcion: '5to A',
		cantidadEstudiantes: 24,
		contenidoResumen: { numeroSemanas: 41, semanasConMaterial: 5 },
		...parcial,
	}) as HorarioProfesorDto;

interface Estado {
	horarios: HorarioProfesorDto[];
	loading?: boolean;
	error?: string | null;
}

function montar(estado: Estado) {
	const loadData = vi.fn();
	const vm = signal({ horarios: estado.horarios, loading: estado.loading ?? false, error: estado.error ?? null });
	TestBed.configureTestingModule({
		providers: [
			provideRouter([]),
			{ provide: ProfesorFacade, useValue: { vm, loadData } },
			{ provide: ThemeService, useValue: { isDarkMode: () => false } },
			{ provide: ErrorHandlerService, useValue: { showWarning: vi.fn() } },
		],
	});
	const fixture = TestBed.createComponent(ProfesorCursosComponent);
	fixture.detectChanges();
	const el = fixture.nativeElement as HTMLElement;
	return { fixture, el, loadData, vm };
}
// #endregion

describe('ProfesorCursosComponent', () => {
	it('loads the schedules on init', () => {
		const { loadData } = montar({ horarios: [clase()] });
		expect(loadData).toHaveBeenCalledTimes(1);
	});

	it('shows loading while the schedules load', () => {
		const { el } = montar({ horarios: [], loading: true });
		expect(el.querySelector('[data-kind="loading"]')).not.toBeNull();
	});

	it('shows an error with retry, not the empty state, when the load fails', () => {
		const { el, loadData } = montar({ horarios: [], error: 'falló' });
		expect(el.querySelector('[data-kind="error"]')).not.toBeNull();
		expect(el.querySelector('[data-kind="empty"]')).toBeNull();

		(el.querySelector('[data-kind="error"] button') as HTMLButtonElement).click();
		expect(loadData).toHaveBeenCalledTimes(2);
	});

	it('shows its own empty state without courses', () => {
		const { el } = montar({ horarios: [] });
		expect(el.querySelector('[data-kind="empty"]')).not.toBeNull();
		expect(el.textContent).toContain('No tienes cursos asignados');
	});

	it('says the summary figures and counts a class without content', () => {
		const { el } = montar({ horarios: [clase(), clase({ id: 2, cursoId: 51, contenidoResumen: undefined })] });
		const resumen = el.querySelector('.cursos__resumen')?.textContent ?? '';
		expect(resumen).toContain('Cursos');
		expect(resumen).toContain('Clases por semana');
		expect(resumen).toContain('Clase sin contenido');
	});

	it('marks the day the server says is today with text, and filters by day', () => {
		const horarios = [
			clase(),
			clase({ id: 2, cursoId: 51, cursoNombre: 'Arte', diaSemana: 2, diaSemanaDescripcion: 'Martes', momentoHoy: 'proxima' }),
		];
		const { fixture, el } = montar({ horarios });
		expect(el.querySelector('.cursos__dias')?.textContent).toContain('HOY');

		const martes = [...el.querySelectorAll<HTMLButtonElement>('.cursos__dia')].find((b) => b.textContent?.includes('Martes'));
		martes?.click();
		fixture.detectChanges();

		expect(martes?.getAttribute('aria-pressed')).toBe('true');
		expect(el.querySelectorAll('app-curso-pair-card')).toHaveLength(1);
		expect(el.querySelector('.cursos__mostrando')?.textContent).toContain('Mostrando 1 de 2 cursos');
	});

	it('switches to the weekly schedule inside the same screen, with each day and its classes', () => {
		const horarios = [clase(), clase({ id: 2, cursoId: 51, cursoNombre: 'Arte', diaSemana: 2, diaSemanaDescripcion: 'Martes' })];
		const { fixture, el } = montar({ horarios });
		expect(el.querySelector('app-profesor-cursos-horario')).toBeNull();

		const boton = [...el.querySelectorAll<HTMLButtonElement>('.cursos__vista')].find((b) => b.textContent?.includes('Horario semanal'));
		boton?.click();
		fixture.detectChanges();

		expect(boton?.getAttribute('aria-pressed')).toBe('true');
		expect(el.querySelector('app-curso-pair-card')).toBeNull();
		expect(el.querySelectorAll('.semana__dia')).toHaveLength(2);
		expect(el.querySelectorAll('.semana__bloque')).toHaveLength(2);
	});
});
