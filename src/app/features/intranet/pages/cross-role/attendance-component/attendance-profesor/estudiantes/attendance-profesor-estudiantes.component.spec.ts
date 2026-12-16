// * P127 F7 · contenedor del cuaderno: justificar (INV-AD11), cerrar y reabrir el día (INV-AD10), «ver como».
// #region Imports
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { testProviders } from '@test';
import { AttendanceSignalRService, StorageService, UserProfileService } from '@core/services';
import { SwService } from '@core/services/sw';
import { ViewAsContextService } from '@core/services/view-as';
import type { EstudianteAsistencia, RevisionDiaEstado, RevisionDiaSalon, SalonProfesor } from '@data/models';
import { AttendanceService, DayReviewApiService } from '@intranet-shared/services';

import { AttendanceProfesorEstudiantesComponent } from './attendance-profesor-estudiantes.component';
// #endregion

// #region Fixtures
const SALON = {
	salonId: 7,
	grado: '3ro Secundaria',
	gradoCodigo: '3S',
	graOrden: 12,
	seccion: 'A',
	nombreSalon: '3ro Secundaria A',
	anio: new Date().getFullYear(),
	esTutor: true,
	totalEstudiantes: 1,
	estudiantes: [],
} as SalonProfesor;

const STUDENT: EstudianteAsistencia = {
	estudianteId: 5,
	dni: '00000005',
	nombreCompleto: 'Estudiante 05',
	grado: '3ro',
	seccion: 'A',
	asistencias: [],
	feriados: [],
	resumen: { presentes: 0, tardanzas: 0, faltas: 0, justificados: 0, diasExigibles: 0, porcentaje: null },
};

const REVIEW: RevisionDiaSalon = {
	salonId: 7,
	nombreSalon: '3ro Secundaria A',
	totalEstudiantes: 1,
	sinRegistro: 1,
	presentes: 0,
	tardanzas: 0,
	faltas: 1,
	justificados: 0,
	pendientes: 0,
	cerrado: false,
	puedeCerrar: true,
	puedeReabrir: false,
	requiereObservacion: false,
};

const ESTADO: RevisionDiaEstado = {
	fecha: '2026-11-17T00:00:00',
	salonesSinCerrar: 1,
	estadoSinRegistro: 'F',
	salones: [REVIEW],
};
// #endregion

describe('AttendanceProfesorEstudiantesComponent (cuaderno)', () => {
	let fixture: ComponentFixture<AttendanceProfesorEstudiantesComponent>;
	let component: AttendanceProfesorEstudiantesComponent;

	const asistencia = {
		getSalonesProfesor: vi.fn(),
		getSalonesProfesorPorHorario: vi.fn(),
		getAsistenciasGrado: vi.fn(),
		justificarAsistencia: vi.fn(),
	};
	const dayReview = { getStatus: vi.fn(), close: vi.fn(), reopen: vi.fn() };
	const viewAs = { activeContext: signal<{ nombreCompleto: string } | null>(null) };

	const root = () => fixture.nativeElement as HTMLElement;
	const button = (label: string) =>
		Array.from(root().querySelectorAll('button')).find((b) => b.textContent?.trim() === label);
	const text = () => root().textContent?.replace(/\s+/g, ' ') ?? '';

	function click(label: string): void {
		const target = button(label);
		if (!target) throw new Error(`No hay botón «${label}»`);
		target.click();
		fixture.detectChanges();
	}

	/** Abre el detalle del lunes 16 (sin fila: falta justificable). */
	function openMonday(): void {
		const cell = component.rows()[0].cells.find((c) => c.day.dayOfMonth === 16);
		component.toggleCell(cell?.key ?? '');
	}

	async function render(estado: RevisionDiaEstado | 'error' = ESTADO): Promise<void> {
		dayReview.getStatus.mockReturnValue(estado === 'error' ? throwError(() => new Error('404')) : of(estado));
		fixture = TestBed.createComponent(AttendanceProfesorEstudiantesComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
		await fixture.whenStable();
		fixture.detectChanges();
	}

	afterEach(() => {
		vi.useRealTimers();
	});

	beforeEach(async () => {
		// * «Hoy» fijo (martes 17/11/2026): el lunes 16 sin fila es una falta justificable.
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 10, 17, 11, 0));
		vi.clearAllMocks();
		viewAs.activeContext.set(null);
		asistencia.getSalonesProfesor.mockReturnValue(of([SALON]));
		asistencia.getSalonesProfesorPorHorario.mockReturnValue(of([]));
		asistencia.getAsistenciasGrado.mockReturnValue(of([STUDENT]));
		asistencia.justificarAsistencia.mockReturnValue(of({ mensaje: 'Justificación guardada correctamente' }));

		await TestBed.configureTestingModule({
			imports: [AttendanceProfesorEstudiantesComponent],
			providers: [
				...testProviders,
				{ provide: AttendanceService, useValue: asistencia },
				{ provide: DayReviewApiService, useValue: dayReview },
				{ provide: ViewAsContextService, useValue: viewAs },
				{ provide: UserProfileService, useValue: { userName: signal('Profesor 04') } },
				{ provide: StorageService, useValue: { getSelectedSalonId: () => null, setSelectedSalonId: vi.fn() } },
				{ provide: SwService, useValue: { invalidateCacheByPattern: vi.fn().mockResolvedValue(0) } },
				{
					provide: AttendanceSignalRService,
					useValue: { connect: () => Promise.resolve(), asistenciaRegistrada$: new Subject() },
				},
			],
		}).compileComponents();
	});

	it('un estudiante sin base de cálculo ve «Sin registros», nunca 0 %', async () => {
		await render();
		expect(root().querySelector('[data-testid="register-percent"]')?.textContent?.trim()).toBe('Sin registros');
	});

	it('dos cambios de mes seguidos: la respuesta atrasada se cancela y no pisa al mes en pantalla', async () => {
		await render();
		const october = new Subject<EstudianteAsistencia[]>();
		const september = new Subject<EstudianteAsistencia[]>();
		asistencia.getAsistenciasGrado.mockReturnValueOnce(october).mockReturnValueOnce(september);

		component.goToMonth(-1);
		component.goToMonth(-1);
		// * Orden invertido: responde primero el último mes pedido y después el que ya no importa.
		september.next([{ ...STUDENT, nombreCompleto: 'Respuesta vigente' }]);
		october.next([{ ...STUDENT, nombreCompleto: 'Respuesta atrasada' }]);
		fixture.detectChanges();

		expect(october.observed).toBe(false);
		expect(component.monthNumber()).toBe(9);
		expect(text()).toContain('Respuesta vigente');
		expect(text()).not.toContain('Respuesta atrasada');
	});

	it('justificar envía «[Motivo] texto» sin el prefijo del servidor y recarga el mes', async () => {
		await render();
		openMonday();
		expect(component.selection()?.cell.canJustify).toBe(true);

		component.justify('[Salud] cita médica');
		await fixture.whenStable();

		expect(asistencia.justificarAsistencia).toHaveBeenCalledWith(5, new Date(2026, 10, 16), '[Salud] cita médica', false);
		expect(asistencia.getAsistenciasGrado).toHaveBeenCalledTimes(2);
		expect(component.selection()).toBeNull();
	});

	it('al cerrar el detalle el foco vuelve a la celda', async () => {
		await render();
		openMonday();
		fixture.detectChanges();
		const cell = root().querySelector('table button[aria-pressed="true"]');

		click('Quitar selección');

		expect(component.selection()).toBeNull();
		expect(document.activeElement).toBe(cell);
	});

	it('el tutor con `puedeCerrar` cierra y la pantalla pinta la marca del servidor', async () => {
		dayReview.close.mockReturnValue(of({ ...REVIEW, cerrado: true, cerradoPor: 'Profesor 04', puedeReabrir: true }));
		await render();
		expect(text()).toContain('Hoy hay 1 estudiante sin registro.');

		click('Cerrar el día');
		// * El primer clic solo pide confirmación.
		expect(dayReview.close).not.toHaveBeenCalled();
		const confirm = Array.from(document.querySelectorAll<HTMLButtonElement>('.edu-confirm-dialog__footer button'));
		expect(confirm.length).toBeGreaterThan(0);
		confirm.at(-1)?.click();
		fixture.detectChanges();

		expect(dayReview.close).toHaveBeenCalledWith(7);
		expect(text()).toContain('El día de hoy está cerrado por Profesor 04');
		expect(button('Reabrir')).toBeDefined();
	});

	it('reabrir el mismo día vuelve a ofrecer el cierre', async () => {
		dayReview.reopen.mockReturnValue(of(REVIEW));
		await render({ ...ESTADO, salones: [{ ...REVIEW, cerrado: true, puedeCerrar: false, puedeReabrir: true }] });

		click('Reabrir');

		expect(dayReview.reopen).toHaveBeenCalledWith(7, ESTADO.fecha, undefined);
		expect(button('Cerrar el día')).toBeDefined();
	});

	it('sin `puedeCerrar` muestra el motivo del servidor y no el botón', async () => {
		await render({ ...ESTADO, salones: [{ ...REVIEW, puedeCerrar: false, motivoNoCierre: 'Aún no se puede cerrar el día' }] });

		expect(text()).toContain('Aún no se puede cerrar el día');
		expect(button('Cerrar el día')).toBeUndefined();
	});

	it('si no es tutor del salón, o el endpoint no existe, no hay botón ni error', async () => {
		await render({ ...ESTADO, salones: [] });
		expect(button('Cerrar el día')).toBeUndefined();

		await render('error');
		expect(button('Cerrar el día')).toBeUndefined();
		expect(root().querySelector('table')).not.toBeNull();
	});

	it('con «ver como» no hay botones de escritura', async () => {
		viewAs.activeContext.set({ nombreCompleto: 'Profesor 04' });
		await render({ ...ESTADO, salones: [{ ...REVIEW, puedeReabrir: true }] });

		expect(button('Cerrar el día')).toBeUndefined();
		openMonday();
		component.justify('[Salud]');
		expect(asistencia.justificarAsistencia).not.toHaveBeenCalled();
	});
});
