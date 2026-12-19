// * Inicio del profesor (P127 F13): cada bloque tiene carga, error y vacío propios; la clase en curso la decide el servidor.
// #region Imports
import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { LOCALE_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { NEVER, of, throwError } from 'rxjs';
import type { Observable } from 'rxjs';
import { describe, expect, it } from 'vitest';

import type {
	AsistenciaDetalle,
	AsistenciaDiaConEstadisticas,
	AsistenciaProfesorDto,
	CalificacionPendienteDto,
	SalonProfesor,
} from '@data/models';
import { UserProfileService } from '@core/services/user';
import { ProfesorApiService, ProfesorCursosApiService } from '@features/intranet/pages/profesor/services';
import type { HorarioProfesorDto } from '@features/intranet/pages/profesor/models';
import { AsistenciaProfesorApiService, AttendanceService } from '@intranet-shared/services';
import { ProfesorHomeComponent } from './profesor-home.component';
// #endregion

registerLocaleData(localeEs);

// #region Fixtures
const clase = (parcial: Partial<HorarioProfesorDto> = {}): HorarioProfesorDto =>
	({
		id: 1,
		horaInicio: '08:00',
		horaFin: '09:30',
		cursoId: 50,
		salonId: 9,
		cursoNombre: 'Matemática',
		salonDescripcion: '5to A',
		momentoHoy: 'en_curso',
		salaAbierta: false,
		...parcial,
	}) as HorarioProfesorDto;

const salon = (parcial: Partial<SalonProfesor> = {}): SalonProfesor =>
	({ salonId: 9, grado: '5to', seccion: 'A', graOrden: 9, esTutor: true, ...parcial }) as SalonProfesor;

const dia = (parcial: Partial<AsistenciaDiaConEstadisticas['estadisticas']> = {}): AsistenciaDiaConEstadisticas =>
	({
		estadisticas: { total: 24, asistio: 8, tardanza: 10, falta: 0, justificado: 0, pendiente: 6, ...parcial },
	}) as AsistenciaDiaConEstadisticas;

const pendiente = (parcial: Partial<CalificacionPendienteDto> = {}): CalificacionPendienteDto => ({
	calificacionId: 7,
	titulo: 'Práctica 1',
	cursoNombre: 'Matemática',
	horarioId: 1,
	cursoId: 50,
	salonId: 9,
	numeroSemana: 2,
	fechaEvaluacion: '2026-12-10',
	totalEstudiantes: 24,
	sinNota: 4,
	...parcial,
});

const marcacion = (estadoCodigo: string): AsistenciaProfesorDto =>
	({ asistencias: [{ estadoCodigo, horaEntrada: '2026-12-18T07:50:00', horaSalida: null } as unknown as AsistenciaDetalle] }) as AsistenciaProfesorDto;

interface Respuestas {
	horarios?: Observable<HorarioProfesorDto[]>;
	salones?: Observable<SalonProfesor[]>;
	dia?: Observable<AsistenciaDiaConEstadisticas>;
	marcacion?: Observable<AsistenciaProfesorDto>;
	pendientes?: Observable<CalificacionPendienteDto[]>;
}

function render(r: Respuestas = {}): HTMLElement {
	TestBed.configureTestingModule({
		providers: [
			provideRouter([]),
			{ provide: LOCALE_ID, useValue: 'es' },
			{ provide: UserProfileService, useValue: { entityId: signal(1) } },
			{ provide: ProfesorApiService, useValue: { getHorarios: () => r.horarios ?? of([]) } },
			{ provide: ProfesorCursosApiService, useValue: { getCalificacionesPendientes: () => r.pendientes ?? of([]) } },
			{
				provide: AsistenciaProfesorApiService,
				useValue: { obtenerMiAsistenciaDia: () => r.marcacion ?? of({ asistencias: [] } as unknown as AsistenciaProfesorDto) },
			},
			{
				provide: AttendanceService,
				useValue: {
					getSalonesProfesor: () => r.salones ?? of([]),
					getAsistenciaDia: () => r.dia ?? of(dia()),
				},
			},
		],
	});
	const fixture = TestBed.createComponent(ProfesorHomeComponent);
	fixture.componentRef.setInput('title', 'Hola');
	fixture.detectChanges();
	return fixture.nativeElement as HTMLElement;
}

const bloque = (el: HTMLElement, id: string): HTMLElement =>
	el.querySelector(`#${id}`)?.closest('section') as HTMLElement;
const BLOQUES = ['inicio-clase', 'inicio-pendientes', 'inicio-horario'];
// #endregion

describe('ProfesorHomeComponent', () => {
	it('mientras no responde el servidor, cada bloque muestra que está cargando', () => {
		const el = render({ horarios: NEVER, marcacion: NEVER, pendientes: NEVER, salones: NEVER });

		for (const id of BLOQUES) {
			expect(bloque(el, id).querySelector('[data-kind="loading"]'), id).not.toBeNull();
		}
	});

	it('si las consultas fallan, cada bloque muestra error con reintento y no un vacío', () => {
		const falla = throwError(() => ({ status: 400 }));
		const el = render({ horarios: falla, marcacion: falla, pendientes: falla });

		for (const id of BLOQUES) {
			expect(bloque(el, id).querySelector('[data-kind="error"]'), id).not.toBeNull();
			expect(bloque(el, id).querySelector('[data-kind="empty"]'), id).toBeNull();
		}
	});

	it('si falla un solo bloque, los demás siguen mostrando sus datos', () => {
		const el = render({
			horarios: of([clase()]),
			pendientes: throwError(() => ({ status: 400 })),
		});

		expect(bloque(el, 'inicio-pendientes').querySelector('[data-kind="error"]')).not.toBeNull();
		expect(bloque(el, 'inicio-clase').textContent).toContain('Matemática');
		expect(bloque(el, 'inicio-horario').querySelector('[data-kind="error"]')).toBeNull();
	});

	describe('clase actual', () => {
		it('con una clase en curso dice «Ahora» y ofrece «Tomar asistencia»', () => {
			const el = render({ horarios: of([clase()]) });
			const texto = bloque(el, 'inicio-clase').textContent ?? '';

			expect(texto).toContain('Ahora');
			expect(texto).toContain('Matemática');
			expect(bloque(el, 'inicio-clase').querySelector('a.boton-accion')?.getAttribute('href')).toBe(
				'/intranet/profesor/cursos/50/9/asistencia',
			);
		});

		it('sin clase en curso muestra la siguiente', () => {
			const el = render({ horarios: of([clase({ momentoHoy: 'proxima', horaInicio: '11:00', horaFin: '12:30' })]) });

			expect(bloque(el, 'inicio-clase').textContent).toContain('Siguiente');
		});

		it('sin clases hoy muestra su vacío', () => {
			const el = render({ horarios: of([clase({ momentoHoy: undefined })]) });

			expect(bloque(el, 'inicio-clase').textContent).toContain('Hoy no tienes clases');
			expect(bloque(el, 'inicio-horario').querySelector('[data-kind="empty"]')).not.toBeNull();
		});

		it('si ya terminaron todas, lo dice y no ofrece tomar asistencia', () => {
			const el = render({ horarios: of([clase({ momentoHoy: 'terminada' })]) });

			expect(bloque(el, 'inicio-clase').textContent).toContain('Ya terminaron tus clases de hoy');
			expect(bloque(el, 'inicio-clase').querySelector('a.boton-accion')).toBeNull();
		});

		it('si el servidor aún no dice el momento de cada clase, no afirma que hoy no hay clases', () => {
			const el = render({ horarios: of([clase({ momentoHoy: undefined, salaAbierta: undefined })]) });

			expect(bloque(el, 'inicio-clase').querySelector('[data-kind="error"]')).not.toBeNull();
		});
	});

	describe('mi marcación', () => {
		it('dice el estado con texto', () => {
			const el = render({ marcacion: of(marcacion('T')) });

			expect(bloque(el, 'inicio-clase').textContent).toContain('Tu marcación de hoy: tardanza');
			expect(bloque(el, 'inicio-clase').textContent).toContain('07:50');
		});

		it('sin marcación lo dice, no queda en blanco', () => {
			const el = render();

			expect(bloque(el, 'inicio-clase').textContent).toContain('Tu marcación de hoy: sin registro');
		});
	});

	describe('mi salón', () => {
		it('un profesor que no es tutor no ve el bloque', () => {
			const el = render({ salones: of([salon({ esTutor: false })]) });

			expect(el.textContent).not.toContain('Mi salón');
		});

		it('un tutor con estudiantes sin marcar ve cuántos y no un 100 %', () => {
			const el = render({ salones: of([salon()]) });
			const texto = el.querySelector('#inicio-salon-9')?.closest('section')?.textContent ?? '';

			expect(texto).toContain('6 estudiantes sin marcar de 24');
			expect(texto).toContain('Sin marcar');
			expect(texto).not.toContain('100');
		});

		it('muestra presentes y porcentaje tal como los entrega el servidor', () => {
			const el = render({ salones: of([salon()]), dia: of(dia({ presentes: 18, porcentajePresentes: 75 })) });
			const texto = el.querySelector('#inicio-salon-9')?.closest('section')?.textContent ?? '';

			expect(texto).toContain('75%');
			expect(texto).toContain('18');
			expect(texto).toContain('/ 24 estudiantes presentes');
		});

		it('si el servidor no entrega presentes no muestra dona ni los calcula', () => {
			const el = render({ salones: of([salon()]) });
			const seccion = el.querySelector('#inicio-salon-9')?.closest('section') as HTMLElement;

			expect(seccion.querySelector('.dona')).toBeNull();
			expect(seccion.textContent).not.toContain('estudiantes presentes');
		});

		it('con varios salones tutor muestra uno por salón', () => {
			const el = render({ salones: of([salon(), salon({ salonId: 10, seccion: 'B' })]) });

			expect(el.querySelector('#inicio-salon-9')).not.toBeNull();
			expect(el.querySelector('#inicio-salon-10')).not.toBeNull();
		});

		it('si falla un salón, muestra error con reintento solo en ese bloque', () => {
			const el = render({ salones: of([salon()]), dia: throwError(() => ({ status: 400 })) });
			const seccion = el.querySelector('#inicio-salon-9')?.closest('section') as HTMLElement;

			expect(seccion.querySelector('[data-kind="error"]')).not.toBeNull();
		});

		it('en un grado sin asistencia biométrica muestra el aviso y ninguna cifra (INV-C11)', () => {
			const el = render({ salones: of([salon({ graOrden: 1 })]) });
			const seccion = el.querySelector('#inicio-salon-9')?.closest('section') as HTMLElement;

			expect(seccion.querySelector('app-attendance-scope-student-notice')).not.toBeNull();
			expect(seccion.querySelector('.reparto')).toBeNull();
		});
	});

	describe('calificaciones pendientes', () => {
		it('con pendientes lista cuántos estudiantes faltan por nota', () => {
			const el = render({ pendientes: of([pendiente()]) });

			expect(bloque(el, 'inicio-pendientes').textContent).toContain('Práctica 1');
			expect(bloque(el, 'inicio-pendientes').textContent).toContain('4 sin nota');
		});

		it('sin pendientes dice que está al día', () => {
			const el = render();

			expect(bloque(el, 'inicio-pendientes').textContent).toContain('Estás al día');
		});
	});
});
