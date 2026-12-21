// * Tests for PermissionsRolesFacade — validates UI orchestration and WAL integration.
// #region Imports
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';

import { PermissionsRolesFacade } from './permisos-roles.facade';
import { PermissionsRolesStore } from './permisos-roles.store';
import {
	PermissionsService,
	RolCapabilityMatrixRow,
	CapabilityCatalogItem,
	ErrorHandlerService,
	WalFacadeHelper,
	SwService,
	WalCrossTabRefetchService,
} from '@core/services';

// #endregion

// #region Mocks
const mockCatalog: CapabilityCatalogItem[] = [
	{ id: 1, codigo: 'USR_VIEW', nombre: 'Ver usuarios', modulo: 'admin', orden: 1 } as CapabilityCatalogItem,
	{ id: 2, codigo: 'USR_EDIT', nombre: 'Editar usuarios', modulo: 'admin', orden: 2 } as CapabilityCatalogItem,
	{ id: 3, codigo: 'HOR_VIEW', nombre: 'Ver horarios', modulo: 'profesor', orden: 1 } as CapabilityCatalogItem,
];

const mockMatrixRows: RolCapabilityMatrixRow[] = [
	{ rolId: 1, rolNombre: 'Director', capabilityIds: [1, 2] },
];

function createMockApi() {
	return {
		getCapabilityCatalog: vi.fn().mockReturnValue(of(mockCatalog)),
		getRolCapabilityMatrix: vi.fn().mockReturnValue(of(mockMatrixRows)),
		setRolCapabilities: vi.fn().mockReturnValue(of('ok')),
	};
}

interface WalConfig {
	optimistic?: { apply: () => void; rollback: () => void };
}

function createMockWal() {
	return {
		execute: vi.fn((config: WalConfig) => {
			config.optimistic?.apply();
		}),
	};
}
// #endregion

// #region Tests
describe('PermissionsRolesFacade', () => {
	let facade: PermissionsRolesFacade;
	let store: PermissionsRolesStore;
	let api: ReturnType<typeof createMockApi>;
	let wal: ReturnType<typeof createMockWal>;

	beforeEach(() => {
		api = createMockApi();
		wal = createMockWal();

		TestBed.configureTestingModule({
			providers: [
				PermissionsRolesFacade,
				PermissionsRolesStore,
				{ provide: PermissionsService, useValue: api },
				{ provide: ErrorHandlerService, useValue: { showError: vi.fn(), showSuccess: vi.fn() } },
				{ provide: WalFacadeHelper, useValue: wal },
				{ provide: SwService, useValue: { invalidateCacheByPattern: vi.fn().mockResolvedValue(undefined) } },
				{ provide: WalCrossTabRefetchService, useValue: { subscribe: vi.fn() } },
			],
		});

		facade = TestBed.inject(PermissionsRolesFacade);
		store = TestBed.inject(PermissionsRolesStore);
	});

	// #region loadAll
	describe('loadAll', () => {
		it('should load catalog and matrix into store', () => {
			facade.loadAll();

			expect(store.catalog()).toEqual(mockCatalog);
			expect(store.matrixRows()).toEqual(mockMatrixRows);
			expect(store.loading()).toBe(false);
		});
	});
	// #endregion

	// #region UI commands — selection
	describe('selectRole / discard', () => {
		it('should select a role with its capabilities and no unsaved changes', () => {
			store.setCatalog(mockCatalog);
			facade.selectRole(mockMatrixRows[0]);

			expect(store.selectedRow()).toEqual(mockMatrixRows[0]);
			expect(store.selectedCapIds()).toEqual([1, 2]);
			expect(store.dirtyCount()).toBe(0);
		});

		it('should discard unsaved changes', () => {
			store.setCatalog(mockCatalog);
			facade.selectRole(mockMatrixRows[0]);
			facade.toggleCapability(3);

			facade.discard();

			expect(store.selectedCapIds()).toEqual([1, 2]);
			expect(store.dirtyCount()).toBe(0);
		});
	});
	// #endregion

	// #region WAL operations — save capabilities
	describe('WAL operations', () => {
		it('should call WAL execute on save with UPDATE operation', () => {
			store.setCatalog(mockCatalog);
			facade.selectRole(mockMatrixRows[0]);

			facade.saveCapabilities();

			expect(wal.execute).toHaveBeenCalledWith(
				expect.objectContaining({
					operation: 'UPDATE',
					resourceId: mockMatrixRows[0].rolId,
					payload: { capabilityIds: mockMatrixRows[0].capabilityIds },
				}),
			);
		});

		it('should do nothing on save without a selected role', () => {
			facade.saveCapabilities();
			expect(wal.execute).not.toHaveBeenCalled();
		});

		it('should update row and selected row optimistically so dirtyCount returns to 0', () => {
			store.setMatrixRows(mockMatrixRows);
			store.setCatalog(mockCatalog);
			facade.selectRole(mockMatrixRows[0]);
			facade.toggleCapability(3);
			expect(store.dirtyCount()).toBe(1);

			facade.saveCapabilities();

			expect(store.matrixRows().find((r) => r.rolId === 1)?.capabilityIds).toEqual([1, 2, 3]);
			expect(store.selectedRow()?.capabilityIds).toEqual([1, 2, 3]);
			expect(store.dirtyCount()).toBe(0);
		});

		it('should roll back the row and selected row, leaving the edit dirty again', () => {
			let rollback: () => void = () => undefined;
			wal.execute.mockImplementation((config: WalConfig) => {
				config.optimistic?.apply();
				rollback = config.optimistic?.rollback ?? rollback;
			});
			store.setMatrixRows(mockMatrixRows);
			store.setCatalog(mockCatalog);
			facade.selectRole(mockMatrixRows[0]);
			facade.toggleCapability(3);
			facade.saveCapabilities();

			rollback();

			expect(store.matrixRows().find((r) => r.rolId === 1)?.capabilityIds).toEqual([1, 2]);
			expect(store.selectedRow()?.capabilityIds).toEqual([1, 2]);
			expect(store.dirtyCount()).toBe(1);
		});
	});
	// #endregion

	// #region Form delegation
	describe('form delegation', () => {
		it('should delegate toggleCapability', () => {
			store.setCatalog(mockCatalog);
			facade.toggleCapability(1);
			expect(store.selectedCapIds()).toContain(1);
		});

		it('should delegate toggleModuloAt', () => {
			store.setCatalog(mockCatalog);
			facade.toggleModuloAt(0);
			expect(store.selectedCapIds()).toEqual([1, 2]);
		});

		it('should delegate setCapBusqueda', () => {
			facade.setCapBusqueda('user');
			expect(store.capBusqueda()).toBe('user');
		});
	});
	// #endregion
});
// #endregion
