// * Asistencia de todos los cursos del salón: un pedido por curso, cada uno con su estado (F9).
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { of, throwError } from 'rxjs';

import { ErrorHandlerService, WalFacadeHelper } from '@core/services';
import { EstudianteApiService } from '../../services/estudiante-api.service';
import { StudentClassroomsFacade } from './estudiante-salones.facade';
import { StudentClassroomsStore } from './estudiante-salones.store';

const resumen = (horarioId: number, porcentaje: number | null) => ({ horarioId, porcentaje, totalClases: 10 }) as never;

describe('StudentClassroomsFacade — resúmenes de asistencia por curso', () => {
	let facade: StudentClassroomsFacade;
	let store: StudentClassroomsStore;
	const api = { getMiAsistencia: vi.fn(), getGruposHorario: vi.fn() };

	beforeEach(() => {
		vi.clearAllMocks();
		TestBed.configureTestingModule({
			providers: [
				{ provide: EstudianteApiService, useValue: api },
				{ provide: ErrorHandlerService, useValue: { showError: vi.fn() } },
				{ provide: WalFacadeHelper, useValue: { execute: vi.fn() } },
			],
		});
		store = TestBed.inject(StudentClassroomsStore);
		facade = TestBed.inject(StudentClassroomsFacade);
	});

	it('pide cada curso por separado y guarda la cifra del servidor', () => {
		api.getMiAsistencia.mockImplementation((id: number) => of(resumen(id, id === 1 ? 90 : null)));

		facade.loadAsistenciaResumenes([1, 2]);

		expect(api.getMiAsistencia).toHaveBeenCalledTimes(2);
		expect(store.asistenciaResumenes()[1]).toEqual({ status: 'ok', data: resumen(1, 90) });
		expect(store.asistenciaResumenes()[2].data?.porcentaje).toBeNull();
	});

	it('el fallo de un curso no tumba a los demás y queda como error, no como vacío', () => {
		api.getMiAsistencia.mockImplementation((id: number) => (id === 2 ? throwError(() => new Error('x')) : of(resumen(id, 80))));

		facade.loadAsistenciaResumenes([1, 2, 3]);

		expect(store.asistenciaResumenes()[1].status).toBe('ok');
		expect(store.asistenciaResumenes()[2]).toEqual({ status: 'error', data: null });
		expect(store.asistenciaResumenes()[3].status).toBe('ok');
	});

	it('reintentar solo repite el curso fallido', () => {
		api.getMiAsistencia.mockImplementation((id: number) => (id === 2 ? throwError(() => new Error('x')) : of(resumen(id, 80))));
		facade.loadAsistenciaResumenes([1, 2]);
		api.getMiAsistencia.mockClear();
		api.getMiAsistencia.mockReturnValue(of(resumen(2, 70)));

		facade.loadAsistenciaResumenes([1, 2]);

		expect(api.getMiAsistencia).toHaveBeenCalledExactlyOnceWith(2);
		expect(store.asistenciaResumenes()[2].status).toBe('ok');
	});

	it('el detalle de un curso ya cargado sale del resumen, sin otro pedido', () => {
		api.getMiAsistencia.mockReturnValue(of(resumen(1, 90)));
		facade.loadAsistenciaResumenes([1]);
		api.getMiAsistencia.mockClear();

		facade.loadAsistencia(1);

		expect(api.getMiAsistencia).not.toHaveBeenCalled();
		expect(store.asistenciaData()?.porcentaje).toBe(90);
		expect(store.asistenciaCursoId()).toBe(1);
	});

	it('un fallo al cargar los grupos queda marcado: no se ve como «sin grupos»', () => {
		api.getGruposHorario.mockReturnValue(throwError(() => new Error('x')));

		facade.loadGrupos(1);

		expect(store.gruposError()).toBe(true);
		expect(store.gruposData()).toBeNull();
	});

	it('cerrar el salón limpia los resúmenes', () => {
		api.getMiAsistencia.mockReturnValue(of(resumen(1, 90)));
		facade.loadAsistenciaResumenes([1]);

		facade.closeDialog();

		expect(store.asistenciaResumenes()).toEqual({});
	});
});
