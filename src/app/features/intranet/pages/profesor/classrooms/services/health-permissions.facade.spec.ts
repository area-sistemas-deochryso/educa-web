import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { WalCrossTabRefetchService, WalFacadeHelper } from '@core/services';
import { HealthPermissionsApiService } from './health-permissions-api.service';
import { HealthPermissionsFacade } from './health-permissions.facade';
import { HealthPermissionsStore } from './health-permissions.store';

const permiso = { id: 1 } as never;
const justificacion = { id: 2 } as never;

describe('HealthPermissionsFacade', () => {
	let facade: HealthPermissionsFacade;
	let store: HealthPermissionsStore;
	const api = {
		getResumen: vi.fn(),
		getEstudiantes: vi.fn(),
		getSintomas: vi.fn(),
		validarFechas: vi.fn(),
	};
	const wal = { execute: vi.fn() };
	/** Configuración que el facade entregó al WAL en la última operación */
	const walOp = () => wal.execute.mock.lastCall?.[0];

	beforeEach(() => {
		vi.resetAllMocks();
		api.getResumen.mockReturnValue(
			of({ permisosSalida: [permiso], justificaciones: [justificacion] }),
		);
		api.getEstudiantes.mockReturnValue(of([{ estudianteId: 10 }]));
		api.getSintomas.mockReturnValue(of([{ id: 3 }]));
		TestBed.configureTestingModule({
			providers: [
				{ provide: HealthPermissionsApiService, useValue: api },
				{ provide: WalFacadeHelper, useValue: wal },
				{ provide: WalCrossTabRefetchService, useValue: { subscribe: vi.fn() } },
			],
		});
		facade = TestBed.inject(HealthPermissionsFacade);
		store = TestBed.inject(HealthPermissionsStore);
	});

	afterEach(() => vi.useRealTimers());

	it('loadResumen llena el store y no vuelve a pedir los síntomas', () => {
		facade.loadResumen(7);
		facade.loadResumen(7);

		expect(facade.vm().permisosSalida).toEqual([permiso]);
		expect(facade.vm().justificaciones).toEqual([justificacion]);
		expect(facade.vm().estudiantes).toHaveLength(1);
		expect(facade.vm().sintomas).toHaveLength(1);
		expect(facade.vm().loading).toBe(false);
		expect(api.getSintomas).toHaveBeenCalledTimes(1);
	});

	it('loadResumen apaga loading si la carga falla', () => {
		api.getResumen.mockReturnValue(throwError(() => new Error('500')));

		facade.loadResumen(7);

		expect(facade.vm().loading).toBe(false);
	});

	it('crearPermisoSalida cierra el diálogo y agrega el permiso al confirmar', () => {
		store.openExitDialog();

		facade.crearPermisoSalida({} as never);
		walOp().optimistic.apply();
		walOp().onCommit(permiso);

		expect(facade.vm().exitDialogVisible).toBe(false);
		expect(facade.vm().permisosSalida).toEqual([permiso]);
	});

	it('crearJustificacion cierra el diálogo y agrega la justificación al confirmar', () => {
		store.openJustificationDialog();

		facade.crearJustificacion(new FormData());
		walOp().optimistic.apply();
		walOp().onCommit(justificacion);

		expect(facade.vm().justificationDialogVisible).toBe(false);
		expect(facade.vm().justificaciones).toEqual([justificacion]);
	});

	it('anularPermisoSalida quita el permiso y el rollback lo restaura', () => {
		store.setPermisosSalida([permiso]);

		facade.anularPermisoSalida(1);
		walOp().optimistic.apply();
		expect(facade.vm().permisosSalida).toEqual([]);

		walOp().optimistic.rollback();
		expect(facade.vm().permisosSalida).toEqual([permiso]);
	});

	it('anularJustificacion quita la justificación y el rollback la restaura', () => {
		store.setJustificaciones([justificacion]);

		facade.anularJustificacion(2);
		walOp().optimistic.apply();
		expect(facade.vm().justificaciones).toEqual([]);

		walOp().optimistic.rollback();
		expect(facade.vm().justificaciones).toEqual([justificacion]);
	});

	it('validarFechas espera 500 ms y guarda el resultado', () => {
		vi.useFakeTimers();
		const resultado = [{ fecha: '2026-03-15' }];
		api.validarFechas.mockReturnValue(of(resultado));

		facade.validarFechas(10, [new Date('2026-03-15T12:00:00Z')]);
		vi.advanceTimersByTime(499);
		expect(api.validarFechas).not.toHaveBeenCalled();
		vi.advanceTimersByTime(1);

		expect(api.validarFechas).toHaveBeenCalledWith({
			estudianteId: 10,
			fechas: ['2026-03-15'],
		});
		expect(facade.vm().fechasValidacion).toEqual(resultado);
	});

	it('validarFechas sin fechas limpia el resultado anterior', () => {
		store.setFechasValidacion([{} as never]);

		facade.validarFechas(10, []);

		expect(facade.vm().fechasValidacion).toEqual([]);
	});
});
