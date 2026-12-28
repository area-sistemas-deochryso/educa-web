// * Tests for VideoconferenciasFacade — validates video conference orchestration.
// #region Imports
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { VideoconferenciasFacade } from './videoconferencias.facade';
import { VideoconferenciasStore } from './videoconferencias.store';
import type { VideoconferenciaItem } from './videoconferencias.models';
import { UserProfileService } from '@core/services/user';
import { AuthService } from '@core/services/auth';
import { ErrorHandlerService } from '@core/services';

// #endregion

// #region Mocks
const mockItem: VideoconferenciaItem = {
	horarioId: 1,
	cursoId: 10,
	cursoNombre: 'Matemática',
	salonDescripcion: '1A',
	diaSemana: 1,
	diaSemanaDescripcion: 'Lunes',
	horaInicio: '08:00',
	horaFin: '09:30',
	profesorNombreCompleto: 'Prof A',
	cantidadEstudiantes: 30,
	habilitada: true,
	aperturaFueraDeHorario: false,
	aperturaDesde: null,
	aperturaHasta: null,
	momentoHoy: null,
	salaAbierta: false,
};

function createMockUserProfile() {
	return {
		userRole: vi.fn().mockReturnValue('Profesor'),
		entityId: vi.fn().mockReturnValue(1),
		displayName: vi.fn().mockReturnValue('Prof A'),
	};
}
// #endregion

// #region Tests
describe('VideoconferenciasFacade', () => {
	let facade: VideoconferenciasFacade;
	let store: VideoconferenciasStore;
	const esDemo = signal(false);

	beforeEach(() => {
		esDemo.set(false);
		TestBed.configureTestingModule({
			providers: [
				VideoconferenciasFacade,
				VideoconferenciasStore,
				provideHttpClient(),
				provideHttpClientTesting(),
				{ provide: UserProfileService, useValue: createMockUserProfile() },
				{ provide: ErrorHandlerService, useValue: { showError: vi.fn() } },
				{ provide: AuthService, useValue: { esDemo: esDemo.asReadonly() } },
			],
		});

		facade = TestBed.inject(VideoconferenciasFacade);
		store = TestBed.inject(VideoconferenciasStore);
	});

	// #region getRoomName — deterministic room naming
	describe('getRoomName', () => {
		it('antepone demo a la sala en la sede demo (ADR-0015)', () => {
			esDemo.set(true);
			expect(facade.getRoomName(7, 'Matemática')).toBe('educawebsalademo7matematica');
		});

		it('should generate deterministic room name', () => {
			expect(facade.getRoomName(1, 'Matemática')).toBe('educawebsala1matematica');
		});

		it('should strip accents and special chars', () => {
			expect(facade.getRoomName(5, 'Comunicación Oral')).toBe(
				'educawebsala5comunicacionoral',
			);
		});

		it('should handle simple names', () => {
			expect(facade.getRoomName(10, 'Arte')).toBe('educawebsala10arte');
		});
	});
	// #endregion

	// #region Sala management delegation
	describe('sala management', () => {
		it('should enter sala', () => {
			facade.enterSala(mockItem);
			expect(store.activeSala()).toEqual(mockItem);
			expect(store.inSala()).toBe(true);
		});

		it('should leave sala', () => {
			facade.enterSala(mockItem);
			facade.leaveSala();
			expect(store.activeSala()).toBeNull();
			expect(store.inSala()).toBe(false);
		});
	});
	// #endregion

	// #region isModerator
	describe('isModerator', () => {
		it('should be true for Profesor', () => {
			expect(facade.isModerator()).toBe(true);
		});
	});
	// #endregion

	// #region loadCursos — guard
	describe('loadCursos guard', () => {
		it('should skip if already loading', () => {
			store.setLoading(true);
			facade.loadCursos();
			// Should not throw or double-load
			expect(store.loading()).toBe(true);
		});
	});
	// #endregion

	// #region loadCursos — fallo de carga
	describe('loadCursos failure', () => {
		const horariosUrl = '/api/Horario/profesor/1';

		it('strict: should surface the error instead of an empty list', () => {
			const http = TestBed.inject(HttpTestingController);

			facade.loadCursos({ strict: true });
			http.expectOne(horariosUrl).flush({ message: 'boom' }, { status: 400, statusText: 'Bad Request' });

			expect(store.error()).not.toBeNull();
			expect(store.items()).toEqual([]);
		});

		it('default: keeps the legacy behavior (failure becomes an empty list, no error)', () => {
			const http = TestBed.inject(HttpTestingController);

			facade.loadCursos();
			http.expectOne(horariosUrl).flush({ message: 'boom' }, { status: 400, statusText: 'Bad Request' });

			expect(store.error()).toBeNull();
			expect(store.items()).toEqual([]);
		});

		it('should map the server-decided momentoHoy and salaAbierta', () => {
			const http = TestBed.inject(HttpTestingController);

			facade.loadCursos();
			http.expectOne(horariosUrl).flush([
				{ id: 1, cursoId: 10, cursoNombre: 'Matemática', salonDescripcion: '1A', diaSemana: 1, diaSemanaDescripcion: 'Lunes', horaInicio: '08:00', horaFin: '09:30', profesorNombreCompleto: null, cantidadEstudiantes: 3, habilitada: true, aperturaFueraDeHorario: false, aperturaDesde: null, aperturaHasta: null, momentoHoy: 'en_curso', salaAbierta: true },
				{ id: 2, cursoId: 11, cursoNombre: 'Arte', salonDescripcion: '1A', diaSemana: 2, diaSemanaDescripcion: 'Martes', horaInicio: '10:00', horaFin: '11:00', profesorNombreCompleto: null, cantidadEstudiantes: 3, habilitada: false, aperturaFueraDeHorario: false, aperturaDesde: null, aperturaHasta: null },
			]);

			expect(store.items().map((i) => [i.momentoHoy, i.salaAbierta])).toEqual([
				['en_curso', true],
				[null, false],
			]);
		});
	});
	// #endregion

	// #region setHabilitacion / sendPresencia — contrato con el BE
	describe('apertura fuera de horario', () => {
		it('should send desde/hasta/motivo when habilitando with apertura', () => {
			const http = TestBed.inject(HttpTestingController);

			facade
				.setHabilitacion(7, true, {
					desde: '2026-10-27T18:00:00',
					hasta: '2026-10-27T20:00:00',
					motivo: 'Recuperación',
				})
				.subscribe();

			const req = http.expectOne('/api/Videoconferencia/7/habilitacion');
			expect(req.request.method).toBe('PUT');
			expect(req.request.body).toEqual({
				habilitada: true,
				desde: '2026-10-27T18:00:00',
				hasta: '2026-10-27T20:00:00',
				motivo: 'Recuperación',
			});
			req.flush(true);
		});

		it('should send nulls when habilitando without apertura (inside class hours)', () => {
			const http = TestBed.inject(HttpTestingController);

			facade.setHabilitacion(7, true).subscribe();

			const req = http.expectOne('/api/Videoconferencia/7/habilitacion');
			expect(req.request.body).toEqual({
				habilitada: true,
				desde: null,
				hasta: null,
				motivo: null,
			});
			req.flush(true);
		});

		it('should post the presence heartbeat to the horario', () => {
			const http = TestBed.inject(HttpTestingController);

			facade.sendPresencia(7).subscribe();

			const req = http.expectOne('/api/Videoconferencia/7/presencia');
			expect(req.request.method).toBe('POST');
			req.flush(true);
		});

		it('should swallow a failed heartbeat instead of erroring', () => {
			const http = TestBed.inject(HttpTestingController);
			const result: boolean[] = [];

			facade.sendPresencia(7).subscribe((ok) => result.push(ok));

			http.expectOne('/api/Videoconferencia/7/presencia').flush('boom', {
				status: 500,
				statusText: 'Server Error',
			});
			expect(result).toEqual([false]);
		});
	});
	// #endregion

	// #region vm
	describe('vm', () => {
		it('should expose store vm', () => {
			expect(facade.vm).toBe(store.vm);
		});
	});
	// #endregion
});
// #endregion
