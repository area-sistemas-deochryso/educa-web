// * Un fallo al cargar notas o asistencia del curso no se ve como «sin datos» (F9).
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CursoHubContextService } from '@intranet-shared/components';
import { EstudianteCursosFacade } from '../../services/estudiante-cursos.facade';
import { EstudianteCursoHubAsistenciaComponent } from './estudiante-curso-hub-asistencia.component';
import { EstudianteCursoHubCalificacionesComponent } from './estudiante-curso-hub-calificaciones.component';

type HubSlot = NonNullable<ReturnType<CursoHubContextService['slot']>>;

describe('pestañas del curso — error distinto de vacío', () => {
	const vm = signal<Record<string, unknown>>({});
	const facade = {
		vm,
		loadMisNotasCurso: vi.fn(),
		refreshMisNotasCurso: vi.fn(),
		loadMiAsistenciaForHub: vi.fn(),
		refreshMiAsistenciaForHub: vi.fn(),
	};
	const text = (el: Element) => el.textContent?.replace(/\s+/g, ' ').trim() ?? '';

	beforeEach(() => {
		vi.clearAllMocks();
		TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: EstudianteCursosFacade, useValue: facade }] });
		TestBed.inject(CursoHubContextService).bind(signal<HubSlot | null>({ id: 5 } as HubSlot));
	});

	it('Calificaciones: si las notas fallaron muestra el error con reintento, no «no hay calificaciones»', () => {
		vm.set({ contentLoading: false, contenido: { id: 7 }, misNotasCurso: null, misNotasLoading: false, misNotasFallo: true });
		const fixture = TestBed.createComponent(EstudianteCursoHubCalificacionesComponent);
		fixture.detectChanges();
		const root = fixture.nativeElement as HTMLElement;

		expect(text(root)).toContain('No pudimos cargar tus calificaciones');
		expect(text(root)).not.toContain('No hay calificaciones registradas');
		Array.from(root.querySelectorAll('button')).find((b) => text(b) === 'Reintentar')?.click();

		expect(facade.refreshMisNotasCurso).toHaveBeenCalledOnce();
	});

	it('Asistencia: si la asistencia falló muestra el error con reintento, no «no hay asistencia»', () => {
		vm.set({ miAsistencia: null, miAsistenciaLoading: false, miAsistenciaFallo: true });
		const fixture = TestBed.createComponent(EstudianteCursoHubAsistenciaComponent);
		fixture.detectChanges();
		const root = fixture.nativeElement as HTMLElement;

		expect(text(root)).toContain('No pudimos cargar tu asistencia');
		expect(text(root)).not.toContain('No hay asistencia disponible');
		Array.from(root.querySelectorAll('button')).find((b) => text(b) === 'Reintentar')?.click();

		expect(facade.refreshMiAsistenciaForHub).toHaveBeenCalledExactlyOnceWith(5);
	});

	it('Asistencia: sin fallo ni datos sigue diciendo que no hay asistencia', () => {
		vm.set({ miAsistencia: null, miAsistenciaLoading: false, miAsistenciaFallo: false });
		const fixture = TestBed.createComponent(EstudianteCursoHubAsistenciaComponent);
		fixture.detectChanges();

		expect(text(fixture.nativeElement as HTMLElement)).toContain('No hay asistencia disponible');
	});
});
