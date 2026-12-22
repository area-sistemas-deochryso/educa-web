// * Tests for PermissionsUsersDataFacade — validates saveOverrides() security-sensitive mutation (grant/deny capabilities per user).
// #region Imports
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';

import { PermissionsUsersDataFacade } from './permisos-usuarios-data.facade';
import { PermissionsUsersStore } from './permisos-usuarios.store';
import {
	ErrorHandlerService,
	PermissionsService,
	SwService,
	WalCrossTabRefetchService,
	WalFacadeHelper,
} from '@core/services';
import type { Observable } from 'rxjs';

// #endregion

// #region Mocks
const mockUsuario = { id: 200, nombre: 'Ana Torres', dni: '12345678' } as never;

function createMockApi() {
	return {
		getCapabilityCatalog: vi.fn().mockReturnValue(of([])),
		getRolCapabilityMatrix: vi.fn().mockReturnValue(of([])),
		searchUsers: vi.fn().mockReturnValue(of({ usuarios: [] })),
		getUsuarioCapabilityOverview: vi
			.fn()
			.mockReturnValue(of({ inheritedCapabilityIds: [1, 2], grantIds: [3], denyIds: [1] })),
		setUsuarioCapabilities: vi.fn().mockReturnValue(of({ mensaje: 'ok' })),
	};
}

/** Superset of the config shapes the tests read from the mocked WalFacadeHelper. */
interface MockWalConfig {
	operation?: string;
	resourceType?: string;
	method?: string;
	payload?: unknown;
	consistencyLevel?: string;
	http$?: () => Observable<unknown>;
	onCommit?: (result?: unknown) => void;
	onError?: (err?: unknown) => void;
}

function createMockWal() {
	return {
		execute: vi.fn((_config: MockWalConfig) => undefined),
	};
}
// #endregion

// #region Tests
describe('PermissionsUsersDataFacade', () => {
	let facade: PermissionsUsersDataFacade;
	let store: PermissionsUsersStore;
	let api: ReturnType<typeof createMockApi>;
	let wal: ReturnType<typeof createMockWal>;
	let errorHandler: {
		showError: ReturnType<typeof vi.fn>;
		showSuccess: ReturnType<typeof vi.fn>;
	};

	beforeEach(() => {
		api = createMockApi();
		wal = createMockWal();
		errorHandler = { showError: vi.fn(), showSuccess: vi.fn() };

		TestBed.configureTestingModule({
			providers: [
				PermissionsUsersDataFacade,
				PermissionsUsersStore,
				{ provide: PermissionsService, useValue: api },
				{ provide: WalFacadeHelper, useValue: wal },
				{ provide: ErrorHandlerService, useValue: errorHandler },
				{
					provide: SwService,
					useValue: { invalidateCacheByPattern: vi.fn().mockResolvedValue(undefined) },
				},
				{ provide: WalCrossTabRefetchService, useValue: { subscribe: vi.fn() } },
			],
		});

		facade = TestBed.inject(PermissionsUsersDataFacade);
		store = TestBed.inject(PermissionsUsersStore);
	});

	// #region saveOverrides
	describe('saveOverrides', () => {
		beforeEach(() => {
			store.setSelectedUsuario(mockUsuario);
			store.setSelectedRolId(5);
			store.setOverview({
				entityId: 200,
				rolId: 5,
				inheritedCapabilityIds: [1, 2],
				grantIds: [3],
				denyIds: [1],
			} as never);
		});

		it('should call WAL execute with exactly the granted and denied capability ids', () => {
			facade.saveOverrides();

			expect(wal.execute).toHaveBeenCalledWith(
				expect.objectContaining({
					operation: 'UPDATE',
					resourceType: 'usuarioCapabilities',
					resourceId: 200,
					method: 'PUT',
					payload: { grants: [3], denies: [1] },
				}),
			);
		});

		it('should show success and reload the overview on commit', () => {
			wal.execute.mockImplementationOnce((config: MockWalConfig) => {
				config.onCommit?.();
			});

			facade.saveOverrides();

			expect(errorHandler.showSuccess).toHaveBeenCalled();
			expect(api.getUsuarioCapabilityOverview).toHaveBeenCalledWith(200, 5);
		});

		it('should invoke the onSettled callback on commit', () => {
			wal.execute.mockImplementationOnce((config: MockWalConfig) => {
				config.onCommit?.();
			});
			const onSettled = vi.fn();

			facade.saveOverrides(onSettled);

			expect(onSettled).toHaveBeenCalled();
		});

		it('should keep the pending edits and invoke onSettled on WAL error', () => {
			wal.execute.mockImplementationOnce((config: MockWalConfig) => {
				config.onError?.(new Error('fail'));
			});
			store.toggleGrant(9);
			const onSettled = vi.fn();

			facade.saveOverrides(onSettled);

			expect(store.grantIds()).toContain(9);
			expect(onSettled).toHaveBeenCalled();
		});

		it('should not save the previous user overrides onto a newly selected user (#205)', () => {
			store.toggleGrant(9);
			facade.selectUsuario({ id: 300, nombre: 'Otro', dni: '87654321' } as never);
			const onSettled = vi.fn();

			facade.saveOverrides(onSettled);

			expect(wal.execute).not.toHaveBeenCalled();
			expect(onSettled).toHaveBeenCalledWith(false);
			expect(store.grantIds()).toEqual([]);
		});

		it('should not save while the overview of the selected user is still loading (#205)', () => {
			store.setLoading(true);

			facade.saveOverrides();

			expect(wal.execute).not.toHaveBeenCalled();
		});

		it('should not call WAL execute without a selected usuario or rol', () => {
			store.setSelectedUsuario(null);

			facade.saveOverrides();

			expect(wal.execute).not.toHaveBeenCalled();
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
