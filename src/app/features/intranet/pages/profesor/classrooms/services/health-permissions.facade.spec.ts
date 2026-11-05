import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { HealthPermissionsFacade } from './health-permissions.facade';
import { HealthPermissionsStore } from './health-permissions.store';
import { HealthPermissionsApiService } from './health-permissions-api.service';
import { WalFacadeHelper } from '@core/services';
import { WalCrossTabRefetchService } from '@core/services';

const mockStore = {
	vm: { permisosSalida: [], justificaciones: [], estudiantes: [], sintomas: [], fechasValidacion: [], loading: false, saving: false, exitDialogVisible: false, justificationDialogVisible: false },
	setPermisosSalida: vi.fn(),
	setJustificaciones: vi.fn(),
	setEstudiantes: vi.fn(),
	setSintomas: vi.fn(),
	setFechasValidacion: vi.fn(),
	clearFechasValidacion: vi.fn(),
	setLoading: vi.fn(),
	setSaving: vi.fn(),
	openExitDialog: vi.fn(),
	closeExitDialog: vi.fn(),
	openJustificationDialog: vi.fn(),
	closeJustificationDialog: vi.fn(),
	addPermisoSalida: vi.fn(),
	addJustificacion: vi.fn(),
	removePermisoSalida: vi.fn(),
	removeJustificacion: vi.fn(),
	getPermisoSalidaById: vi.fn(),
	getJustificacionById: vi.fn(),
};

const mockApi = {
	getResumen: vi.fn(),
	getEstudiantes: vi.fn(),
	getSintomas: vi.fn(),
	validarFechas: vi.fn(),
	crearPermisoSalida: vi.fn(),
	anularPermisoSalida: vi.fn(),
	crearJustificacion: vi.fn(),
	anularJustificacion: vi.fn(),
	getSalones: vi.fn(),
};

const mockWal = {
	execute: vi.fn(),
};

const mockCrossTabRefetch = {
	subscribe: vi.fn(),
};

describe('HealthPermissionsFacade', () => {
	let facade: HealthPermissionsFacade;

	beforeEach(() => {
		vi.clearAllMocks();

		TestBed.configureTestingModule({
			providers: [
				HealthPermissionsFacade,
				{ provide: HealthPermissionsStore, useValue: mockStore },
				{ provide: HealthPermissionsApiService, useValue: mockApi },
				{ provide: WalFacadeHelper, useValue: mockWal },
				{ provide: WalCrossTabRefetchService, useValue: mockCrossTabRefetch },
			],
		});

		facade = TestBed.inject(HealthPermissionsFacade);
	});

	it('debe crear el facade con dependencias', () => {
		expect(facade).toBeTruthy();
		expect(facade.vm).toBeDefined();
		expect(typeof facade.loadResumen).toBe('function');
		expect(typeof facade.crearPermisoSalida).toBe('function');
		expect(typeof facade.anularPermisoSalida).toBe('function');
		expect(typeof facade.crearJustificacion).toBe('function');
		expect(typeof facade.anularJustificacion).toBe('function');
		expect(typeof facade.validarFechas).toBe('function');
		expect(typeof facade.openExitDialog).toBe('function');
		expect(typeof facade.closeExitDialog).toBe('function');
		expect(typeof facade.openJustificationDialog).toBe('function');
		expect(typeof facade.closeJustificationDialog).toBe('function');
	});

	it('debe tener vm expuesto desde el store', () => {
		expect(facade.vm).toBe(mockStore.vm);
	});

	it('debe tener métodos de UI que delegan al store', () => {
		facade.openExitDialog();
		expect(mockStore.openExitDialog).toHaveBeenCalled();

		facade.closeExitDialog();
		expect(mockStore.closeExitDialog).toHaveBeenCalled();

		facade.openJustificationDialog();
		expect(mockStore.openJustificationDialog).toHaveBeenCalled();

		facade.closeJustificationDialog();
		expect(mockStore.closeJustificationDialog).toHaveBeenCalled();
	});
});
