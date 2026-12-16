// #region Imports
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Subject, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { testProviders } from '@test';
import { AttendanceSignalRService, StorageService } from '@core/services';
import { SwService } from '@core/services/sw';
import { ViewAsContextService } from '@core/services/view-as';
import { RevisionDiaEstado, RevisionDiaSalon } from '@data/models';
import { AttendanceService, DayReviewApiService, DirectorAttendanceApiService } from '@intranet-shared/services';

import { AttendanceDateContext } from '../../attendance-date-context';
import { ClassroomPanelComponent } from './classroom-panel.component';
// #endregion

// #region Datos (sintéticos)
function salon(salonId: number, overrides: Partial<RevisionDiaSalon> = {}): RevisionDiaSalon {
	return {
		salonId,
		nombreSalon: salonId === 1 ? 'Cuarto - A' : 'Quinto - A',
		totalEstudiantes: 2,
		sinRegistro: 0,
		presentes: 2,
		tardanzas: 0,
		faltas: 0,
		justificados: 0,
		pendientes: 0,
		cerrado: false,
		puedeCerrar: true,
		puedeReabrir: false,
		requiereObservacion: false,
		...overrides,
	};
}

const PENDIENTE = salon(2, { sinRegistro: 1, presentes: 1, faltas: 1 });

function estado(salones: RevisionDiaSalon[] = [salon(1), PENDIENTE]): RevisionDiaEstado {
	return { fecha: '2026-11-17T00:00:00', salonesSinCerrar: salones.length, estadoSinRegistro: 'F', salones };
}

const DIRECTORY = [
	{ salonId: 1, grado: 'Cuarto', seccion: 'A' },
	{ salonId: 2, grado: 'Quinto', seccion: 'A' },
];

const STUDENTS = [
	{ estudianteId: 10, dni: '00000010', nombreCompleto: 'Estudiante 10', asistencias: [{ estadoCodigo: 'A', horaEntrada: null }] },
	{ estudianteId: 11, dni: '00000011', nombreCompleto: 'Estudiante 11', asistencias: [] },
];
// #endregion

describe('ClassroomPanelComponent', () => {
	let fixture: ComponentFixture<ClassroomPanelComponent>;

	const api = { getSalonesDirector: vi.fn(), getAsistenciaDiaDirector: vi.fn() };
	const attendance = { justificarAsistencia: vi.fn() };
	const dayReview = { getStatus: vi.fn(), close: vi.fn(), reopen: vi.fn() };
	const viewAs = { activeContext: signal<{ nombreCompleto: string } | null>(null) };

	const root = () => fixture.nativeElement as HTMLElement;
	const text = () => root().textContent?.replace(/\s+/g, ' ') ?? '';
	const buttons = () => Array.from(document.body.querySelectorAll('button'));
	const button = (label: string) => buttons().find((b) => b.textContent?.replace(/\s+/g, ' ').trim() === label);
	const salonNames = () => Array.from(root().querySelectorAll('.salon__name')).map((e) => e.textContent?.trim());

	async function settle(): Promise<void> {
		for (let i = 0; i < 3; i++) {
			fixture.detectChanges();
			await fixture.whenStable();
		}
	}

	async function click(label: string): Promise<void> {
		const target = button(label);
		if (!target) throw new Error(`No hay botón «${label}»`);
		target.click();
		await settle();
	}

	async function render(review: RevisionDiaEstado = estado()): Promise<void> {
		dayReview.getStatus.mockReturnValue(of(review));
		fixture = TestBed.createComponent(ClassroomPanelComponent);
		await settle();
	}

	beforeEach(async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 10, 17, 11, 0));
		vi.clearAllMocks();
		viewAs.activeContext.set(null);
		api.getSalonesDirector.mockReturnValue(of(DIRECTORY));
		api.getAsistenciaDiaDirector.mockReturnValue(of({ estudiantes: STUDENTS }));
		attendance.justificarAsistencia.mockReturnValue(of({ mensaje: 'Justificación guardada' }));

		await TestBed.configureTestingModule({
			imports: [ClassroomPanelComponent],
			providers: [
				...testProviders,
				AttendanceDateContext,
				{ provide: DirectorAttendanceApiService, useValue: api },
				{ provide: AttendanceService, useValue: attendance },
				{ provide: DayReviewApiService, useValue: dayReview },
				{ provide: ViewAsContextService, useValue: viewAs },
				{ provide: StorageService, useValue: { getSelectedGradoSeccionDirector: () => null, setSelectedGradoSeccionDirector: vi.fn() } },
				{ provide: SwService, useValue: { invalidateCacheByPattern: vi.fn().mockResolvedValue(0) } },
				{ provide: AttendanceSignalRService, useValue: { connect: () => Promise.resolve(), asistenciaRegistrada$: new Subject() } },
			],
		}).compileComponents();
	});

	afterEach(() => {
		fixture?.destroy();
		vi.useRealTimers();
	});

	it('ordena los salones por pendientes y abre el primero', async () => {
		await render();

		expect(salonNames()).toEqual(['Quinto - A', 'Cuarto - A']);
		expect(api.getAsistenciaDiaDirector).toHaveBeenLastCalledWith('Quinto', 'A', expect.any(Date));
	});

	it('un salón con estudiantes sin registro nunca dice «Completo»', async () => {
		await render(estado([PENDIENTE]));

		expect(text()).toContain('1 sin registro');
		expect(text()).not.toContain('Completo');
		expect(text()).not.toContain('%');
	});

	it('los estados son filtros con conteo', async () => {
		await render();

		await click('Falta 1');

		expect(text()).toContain('Estudiante 11');
		expect(text()).not.toContain('Estudiante 10');
	});

	it('cambiar de día vuelve a pedir salones y estudiantes de esa fecha', async () => {
		await render();

		fixture.componentInstance.previousDay();
		await settle();

		expect(dayReview.getStatus).toHaveBeenLastCalledWith('2026-11-16');
		const [, , date] = api.getAsistenciaDiaDirector.mock.lastCall ?? [];
		expect((date as Date).getDate()).toBe(16);
	});

	it('justificar recarga la tabla y las cifras aunque la respuesta no traiga «success»', async () => {
		await render();
		const studentCalls = api.getAsistenciaDiaDirector.mock.calls.length;
		const reviewCalls = dayReview.getStatus.mock.calls.length;

		await click('Justificar');
		const submit = buttons().filter((b) => b.textContent?.trim() === 'Justificar').at(-1);
		submit?.click();
		await settle();

		expect(attendance.justificarAsistencia).toHaveBeenCalledWith(11, expect.any(Date), '[Salud]', false);
		expect(api.getAsistenciaDiaDirector.mock.calls.length).toBeGreaterThan(studentCalls);
		expect(dayReview.getStatus.mock.calls.length).toBeGreaterThan(reviewCalls);
	});

	it('cierra el día tras confirmar y vuelve a leer el estado', async () => {
		dayReview.close.mockReturnValue(of({ ...PENDIENTE, cerrado: true }));
		await render();
		const reviewCalls = dayReview.getStatus.mock.calls.length;

		await click('Cerrar el día');
		const accept = buttons().filter((b) => b.textContent?.trim() === 'Cerrar el día').at(-1);
		accept?.click();
		await settle();

		expect(dayReview.close).toHaveBeenCalledWith(2);
		expect(dayReview.getStatus.mock.calls.length).toBeGreaterThan(reviewCalls);
	});

	it('reabrir un día pasado exige una observación de 10 caracteres', async () => {
		dayReview.reopen.mockReturnValue(of(PENDIENTE));
		await render(estado([{ ...PENDIENTE, cerrado: true, puedeReabrir: true, requiereObservacion: true }]));

		await click('Reabrir');

		expect(dayReview.reopen).not.toHaveBeenCalled();
		const note = document.body.querySelector<HTMLInputElement>('#reopen-note');
		expect(note).not.toBeNull();
		const submit = () => buttons().filter((b) => b.textContent?.trim() === 'Reabrir').at(-1);
		expect(submit()?.disabled).toBe(true);

		if (note) {
			note.value = 'Se cerró por error';
			note.dispatchEvent(new Event('input'));
		}
		await settle();
		submit()?.click();
		await settle();

		expect(dayReview.reopen).toHaveBeenCalledWith(2, '2026-11-17T00:00:00', 'Se cerró por error');
	});

	it('con «ver como» no hay botones de escritura', async () => {
		viewAs.activeContext.set({ nombreCompleto: 'Profesor 04' });
		await render();

		expect(button('Justificar')).toBeUndefined();
		expect(button('Cerrar el día')).toBeUndefined();
	});

	it('los accesos a reportes y registros tienen texto', async () => {
		await render();
		const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

		await click('Reportes');
		await click('Editar registros');

		expect(navigate.mock.calls.map((c) => c[0])).toEqual([
			['/intranet/admin/asistencias/reportes'],
			['/intranet/admin/asistencias/gestion'],
		]);
	});
});
