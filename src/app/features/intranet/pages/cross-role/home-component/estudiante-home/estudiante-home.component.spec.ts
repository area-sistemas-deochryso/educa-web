// * Inicio del estudiante (P127 F8): cada bloque tiene carga, error y vacío propios; la sala la decide el servidor.
// #region Imports
import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { LOCALE_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NEVER, of, throwError } from 'rxjs';
import type { Observable } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import type { ResumenAsistencia } from '@data/models';
import { AttendanceService, TareasPendientesService } from '@intranet-shared/services';
import { SalonMensajeriaApiService } from '@features/intranet/pages/cross-role/mensajeria/services/mensajeria-api.service';
import type { HorarioProfesorDto } from '@features/intranet/pages/estudiante/models/estudiante.models';
import { EstudianteApiService } from '@features/intranet/pages/estudiante/services/estudiante-api.service';
import { EstudianteHomeComponent } from './estudiante-home.component';
// #endregion

registerLocaleData(localeEs);

// #region Fixtures
const clase = (parcial: Partial<HorarioProfesorDto> = {}): HorarioProfesorDto =>
	({
		id: 1,
		horaInicio: '08:00',
		horaFin: '09:00',
		cursoId: 50,
		cursoNombre: 'Matemática',
		profesorNombreCompleto: 'Profesora de prueba',
		salonDescripcion: '5to A',
		momentoHoy: 'en_curso',
		salaAbierta: false,
		...parcial,
	}) as HorarioProfesorDto;

const asistencia = (parcial: Partial<ResumenAsistencia> = {}): ResumenAsistencia =>
	({
		graOrden: 9,
		detalle: [],
		feriados: [],
		resumen: { presentes: 0, tardanzas: 0, faltas: 0, justificados: 0, diasExigibles: 0, porcentaje: null },
		...parcial,
	}) as ResumenAsistencia;

interface Respuestas {
	horarios?: Observable<HorarioProfesorDto[]>;
	asistencia?: Observable<ResumenAsistencia>;
	otros?: Observable<never[]>;
	tareasFallan?: boolean;
}

function render(r: Respuestas = {}): HTMLElement {
	TestBed.configureTestingModule({
		providers: [
			provideRouter([]),
			{ provide: LOCALE_ID, useValue: 'es' },
			{
				provide: EstudianteApiService,
				useValue: {
					getMisHorariosActuales: () => r.horarios ?? of([]),
					getMisNotas: () => r.otros ?? of([]),
				},
			},
			{ provide: SalonMensajeriaApiService, useValue: { getAnuncios: () => r.otros ?? of([]) } },
			{ provide: AttendanceService, useValue: { getMisAsistencias: () => r.asistencia ?? of(asistencia()) } },
			{
				provide: TareasPendientesService,
				useValue: {
					tareas: signal([]),
					loaded: signal(true),
					failed: signal(r.tareasFallan ?? false),
					refresh: vi.fn(),
				},
			},
		],
	});
	const fixture = TestBed.createComponent(EstudianteHomeComponent);
	fixture.componentRef.setInput('title', 'Hola');
	fixture.detectChanges();
	return fixture.nativeElement as HTMLElement;
}

const bloque = (el: HTMLElement, id: string): HTMLElement =>
	el.querySelector(`#${id}`)?.closest('section') as HTMLElement;
const BLOQUES = ['inicio-clases', 'inicio-tareas', 'inicio-nota', 'inicio-asistencia', 'inicio-anuncios'];
// #endregion

describe('EstudianteHomeComponent', () => {
	it('mientras no responde el servidor, cada bloque pedido muestra que está cargando', () => {
		const el = render({ horarios: NEVER, asistencia: NEVER, otros: NEVER });

		for (const id of ['inicio-clases', 'inicio-nota', 'inicio-asistencia', 'inicio-anuncios']) {
			expect(bloque(el, id).querySelector('[data-kind="loading"]'), id).not.toBeNull();
		}
	});

	it('si las consultas fallan, cada bloque muestra error y no un vacío', () => {
		const falla = throwError(() => ({ status: 404 }));
		const el = render({ horarios: falla, asistencia: falla, otros: falla, tareasFallan: true });

		for (const id of BLOQUES) {
			expect(bloque(el, id).querySelector('[data-kind="error"]'), id).not.toBeNull();
			expect(bloque(el, id).querySelector('[data-kind="empty"]'), id).toBeNull();
		}
	});

	it('sin datos, cada bloque muestra su vacío', () => {
		const el = render();

		for (const id of ['inicio-clases', 'inicio-tareas', 'inicio-nota', 'inicio-anuncios']) {
			expect(bloque(el, id).querySelector('[data-kind="empty"]'), id).not.toBeNull();
		}
		expect(bloque(el, 'inicio-asistencia').textContent).toContain('Sin registros este mes');
		expect(bloque(el, 'inicio-asistencia').textContent).not.toContain('0 %');
	});

	it('en un grado sin asistencia biométrica muestra el aviso y ninguna cifra (INV-C11)', () => {
		const el = render({ asistencia: of(asistencia({ graOrden: 1 })) });
		const texto = bloque(el, 'inicio-asistencia').textContent ?? '';

		expect(el.querySelector('app-attendance-scope-student-notice')).not.toBeNull();
		expect(texto).not.toContain('%');
	});

	it('no ofrece la sala si el servidor no dice que está abierta, aunque la clase esté en curso', () => {
		const el = render({ horarios: of([clase({ salaAbierta: false })]) });

		expect(bloque(el, 'inicio-clases').textContent).toContain('En curso');
		expect(bloque(el, 'inicio-clases').textContent).not.toContain('Unirme a la sala');
	});

	it('ofrece la sala cuando el servidor dice que está abierta', () => {
		const el = render({ horarios: of([clase({ salaAbierta: true })]) });

		expect(bloque(el, 'inicio-clases').textContent).toContain('Unirme a la sala');
	});

	it('muestra el avance de la clase en curso y «Semana N de M» cuando el servidor los envía', () => {
		const el = render({
			horarios: of([clase({ progresoClase: 67, contenidoResumen: { numeroSemanas: 41, semanasConMaterial: 2, semanaActual: 38 } })]),
		});

		const barra = bloque(el, 'inicio-clases').querySelector('[role="progressbar"]');
		expect(barra?.getAttribute('aria-valuenow')).toBe('67');
		expect(el.querySelector('.inicio-header')?.textContent).toContain('Semana 38 de 41');
	});

	it('sin esos datos no muestra barra ni semana', () => {
		const el = render({ horarios: of([clase()]) });

		expect(bloque(el, 'inicio-clases').querySelector('[role="progressbar"]')).toBeNull();
		expect(el.querySelector('.inicio-header')?.textContent).not.toContain('Semana');
	});

	it('solo lista las clases que el servidor marca como de hoy', () => {
		const el = render({
			horarios: of([clase(), clase({ id: 2, cursoNombre: 'Inglés', momentoHoy: undefined })]),
		});

		expect(bloque(el, 'inicio-clases').textContent).toContain('Matemática');
		expect(bloque(el, 'inicio-clases').textContent).not.toContain('Inglés');
	});

	it('si el servidor aún no dice el momento de cada clase, no afirma que hoy no hay clases', () => {
		const el = render({ horarios: of([clase({ momentoHoy: undefined, salaAbierta: undefined })]) });

		expect(bloque(el, 'inicio-clases').querySelector('[data-kind="error"]')).not.toBeNull();
	});
});
