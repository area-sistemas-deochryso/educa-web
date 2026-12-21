// * Tests for PermissionsRolesStore — validates role-capability state management.
// #region Imports
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { PermissionsRolesStore } from './permisos-roles.store';
import { CapabilityCatalogItem, RolCapabilityMatrixRow } from '@core/services';

// #endregion

// #region Test fixtures
const mockCatalog: CapabilityCatalogItem[] = [
	{ id: 1, codigo: 'USR_VIEW', nombre: 'Ver usuarios', modulo: 'admin', descripcion: 'Ver lista de usuarios', orden: 1 } as CapabilityCatalogItem,
	{ id: 2, codigo: 'USR_EDIT', nombre: 'Editar usuarios', modulo: 'admin', descripcion: 'Editar datos de usuario', orden: 2 } as CapabilityCatalogItem,
	{ id: 3, codigo: 'HOR_VIEW', nombre: 'Ver horarios', modulo: 'profesor', descripcion: 'Ver horarios', orden: 1 } as CapabilityCatalogItem,
	{ id: 4, codigo: 'ASI_VIEW', nombre: 'Ver asistencia', modulo: 'profesor', descripcion: 'Ver asistencia', orden: 2 } as CapabilityCatalogItem,
];

const mockMatrixRows: RolCapabilityMatrixRow[] = [
	{ rolId: 1, rolNombre: 'Director', capabilityIds: [1, 2] },
	{ rolId: 2, rolNombre: 'Profesor', capabilityIds: [3, 4] },
];
// #endregion

// #region Tests
describe('PermissionsRolesStore', () => {
	let store: PermissionsRolesStore;

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [PermissionsRolesStore],
		});
		store = TestBed.inject(PermissionsRolesStore);
		store.setCatalog(mockCatalog);
		store.setMatrixRows(mockMatrixRows);
	});

	// #region Initial state
	describe('initial state', () => {
		it('should have default UI state and no selection', () => {
			const fresh = TestBed.runInInjectionContext(() => new PermissionsRolesStore());
			expect(fresh.loading()).toBe(false);
			expect(fresh.error()).toBeNull();
			expect(fresh.selectedRow()).toBeNull();
			expect(fresh.selectedCapIds()).toEqual([]);
			expect(fresh.dirtyCount()).toBe(0);
		});
	});
	// #endregion

	// #region Data commands
	describe('data commands', () => {
		it('should set loading and error', () => {
			store.setLoading(true);
			expect(store.loading()).toBe(true);

			store.setError('Error');
			expect(store.error()).toBe('Error');

			store.clearError();
			expect(store.error()).toBeNull();
		});

		it('should update row capabilities by rolId without touching other rows', () => {
			store.updateRowCapabilities(1, [1, 2, 3]);

			expect(store.matrixRows().find((r) => r.rolId === 1)?.capabilityIds).toEqual([1, 2, 3]);
			expect(store.matrixRows().find((r) => r.rolId === 2)?.capabilityIds).toEqual([3, 4]);
		});

		it('should refresh the selected row when matrix rows are reloaded', () => {
			store.selectRole(mockMatrixRows[0]);
			store.setMatrixRows([{ rolId: 1, rolNombre: 'Director', capabilityIds: [1] }, mockMatrixRows[1]]);

			expect(store.selectedRow()?.capabilityIds).toEqual([1]);
		});
	});
	// #endregion

	// #region selectRole / discard
	describe('selectRole', () => {
		it('should select the row and copy its capabilities', () => {
			store.selectRole(mockMatrixRows[0]);

			expect(store.selectedRow()).toEqual(mockMatrixRows[0]);
			expect(store.selectedCapIds()).toEqual([1, 2]);
			expect(store.selectedCapIds()).not.toBe(mockMatrixRows[0].capabilityIds);
		});

		it('should ignore a role change while there are unsaved changes', () => {
			store.selectRole(mockMatrixRows[0]);
			store.toggleCapability(3);

			store.selectRole(mockMatrixRows[1]);

			expect(store.selectedRow()?.rolId).toBe(1);
			expect(store.selectedCapIds()).toContain(3);
		});

		it('should allow a role change once changes are discarded', () => {
			store.selectRole(mockMatrixRows[0]);
			store.toggleCapability(3);
			store.discard();

			store.selectRole(mockMatrixRows[1]);

			expect(store.selectedRow()?.rolId).toBe(2);
		});
	});

	describe('discard', () => {
		it('should restore the saved capabilities', () => {
			store.selectRole(mockMatrixRows[0]);
			store.toggleCapability(1);
			store.toggleCapability(3);

			store.discard();

			expect(store.selectedCapIds()).toEqual([1, 2]);
			expect(store.dirtyCount()).toBe(0);
		});

		it('should do nothing without a selected role', () => {
			store.discard();
			expect(store.selectedCapIds()).toEqual([]);
		});
	});
	// #endregion

	// #region dirtyCount
	describe('dirtyCount', () => {
		it('should be 0 right after selecting', () => {
			store.selectRole(mockMatrixRows[0]);
			expect(store.dirtyCount()).toBe(0);
		});

		it('should count additions and removals', () => {
			store.selectRole(mockMatrixRows[0]);
			store.toggleCapability(3);
			store.toggleCapability(1);

			expect(store.dirtyCount()).toBe(2);
		});

		it('should go back to 0 when a change is reverted by hand', () => {
			store.selectRole(mockMatrixRows[0]);
			store.toggleCapability(3);
			store.toggleCapability(3);

			expect(store.dirtyCount()).toBe(0);
		});

		it('should go back to 0 once the saved row is updated', () => {
			store.selectRole(mockMatrixRows[0]);
			store.toggleCapability(3);

			store.updateRowCapabilities(1, store.selectedCapIds());

			expect(store.dirtyCount()).toBe(0);
		});

		it('should return to dirty when the saved row is rolled back', () => {
			store.selectRole(mockMatrixRows[0]);
			store.toggleCapability(3);
			store.updateRowCapabilities(1, store.selectedCapIds());

			store.updateRowCapabilities(1, [1, 2]);

			expect(store.dirtyCount()).toBe(1);
		});
	});
	// #endregion

	// #region Capability toggling
	describe('toggleCapability', () => {
		it('should add capability when not selected', () => {
			store.selectRole(mockMatrixRows[0]);
			store.toggleCapability(3);
			expect(store.selectedCapIds()).toContain(3);
		});

		it('should remove capability when already selected', () => {
			store.selectRole(mockMatrixRows[0]);
			store.toggleCapability(1);

			expect(store.selectedCapIds()).not.toContain(1);
			expect(store.selectedCapIds()).toContain(2);
		});
	});
	// #endregion

	// #region toggleModuloAt
	describe('toggleModuloAt', () => {
		it('should select every capability of the module when not all are selected', () => {
			store.selectRole({ rolId: 3, rolNombre: 'Promotor', capabilityIds: [] });

			store.toggleModuloAt(0);

			expect(store.selectedCapIds()).toEqual([1, 2]);
			expect(store.modulosCapabilities()[0].seleccionadas).toBe(2);
		});

		it('should complete a partially selected module', () => {
			store.selectRole({ rolId: 3, rolNombre: 'Promotor', capabilityIds: [1] });

			store.toggleModuloAt(0);

			expect(store.selectedCapIds()).toEqual([1, 2]);
		});

		it('should deselect the module when all of it is selected', () => {
			store.selectRole(mockMatrixRows[0]);

			store.toggleModuloAt(0);

			expect(store.selectedCapIds()).toEqual([]);
		});

		it('should do nothing when the index is out of range', () => {
			store.selectRole(mockMatrixRows[0]);

			store.toggleModuloAt(5);

			expect(store.selectedCapIds()).toEqual([1, 2]);
		});
	});
	// #endregion

	// #region visibleModulos
	describe('visibleModulos', () => {
		it('should list every module with its counters', () => {
			store.selectRole(mockMatrixRows[0]);

			const modulos = store.visibleModulos();

			expect(modulos.map((m) => [m.nombre, m.seleccionadas, m.total, m.allSelected])).toEqual([
				['Admin', 2, 2, true],
				['Profesor', 0, 2, false],
			]);
		});

		it('should filter capabilities by name, code or description and drop empty modules', () => {
			store.selectRole(mockMatrixRows[0]);
			store.setCapBusqueda('HOR_VIEW');

			const modulos = store.visibleModulos();

			expect(modulos).toHaveLength(1);
			expect(modulos[0].nombre).toBe('Profesor');
			expect(modulos[0].capabilities.map((c) => c.id)).toEqual([3]);
			expect(modulos[0].total).toBe(2);
			expect(modulos[0].index).toBe(1);
		});
	});
	// #endregion

	// #region Computed — capsCountLabel
	describe('capsCountLabel', () => {
		it('should show singular for 1 capability', () => {
			store.selectRole({ rolId: 3, rolNombre: 'Promotor', capabilityIds: [1] });
			expect(store.capsCountLabel()).toBe('1 capability seleccionada');
		});

		it('should show plural for multiple capabilities', () => {
			store.selectRole({ rolId: 3, rolNombre: 'Promotor', capabilityIds: [1, 2, 3] });
			expect(store.capsCountLabel()).toBe('3 capabilities seleccionadas');
		});
	});
	// #endregion

	// #region ViewModel
	describe('vm', () => {
		it('should compose all state', () => {
			store.selectRole(mockMatrixRows[0]);
			store.toggleCapability(3);

			const vm = store.vm();

			expect(vm.matrixRows).toHaveLength(2);
			expect(vm.catalog).toHaveLength(4);
			expect(vm.loading).toBe(false);
			expect(vm.selectedRow?.rolId).toBe(1);
			expect(vm.dirtyCount).toBe(1);
		});
	});
	// #endregion
});
// #endregion
