// * Tests for PermissionsRolesComponent — aviso de cambios sin guardar (selección de rol, salida de ruta, beforeunload).
// #region Imports
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';

import type { RolCapabilityMatrixRow } from '@core/services';
import { UnsavedChangesPromptService } from '@intranet-shared/services';

import { CapabilityScopesFacade } from '../permisos-hub';
import { PermissionsRolesComponent } from './permisos-roles.component';
import { PermissionsRolesFacade } from './services';
// #endregion

// #region Helpers
const director: RolCapabilityMatrixRow = { rolId: 1, rolNombre: 'Director', capabilityIds: [1, 2] };
const profesor: RolCapabilityMatrixRow = { rolId: 2, rolNombre: 'Profesor', capabilityIds: [3] };

interface PromptOptions { canSave: boolean; save: () => Promise<boolean>; message: string }

function buildVm(overrides: Record<string, unknown> = {}) {
	return {
		loading: false,
		error: null,
		catalog: [],
		matrixRows: [director, profesor],
		selectedRow: director,
		selectedCapIds: [1, 2],
		dirtyCount: 0,
		modulosCapabilities: [],
		visibleModulos: [],
		capBusqueda: '',
		capsCountLabel: '',
		...overrides,
	};
}
// #endregion

describe('PermissionsRolesComponent unsaved changes', () => {
	const vm = signal(buildVm());
	const facade = {
		vm,
		loadAll: vi.fn(),
		refresh: vi.fn(),
		selectRole: vi.fn(),
		discard: vi.fn(),
		saveCapabilities: vi.fn(),
		toggleCapability: vi.fn(),
		toggleModuloAt: vi.fn(),
		setCapBusqueda: vi.fn(),
	};
	const prompt = { confirmProceed: vi.fn<(opts: PromptOptions) => Promise<boolean>>() };

	function create(): PermissionsRolesComponent {
		return TestBed.createComponent(PermissionsRolesComponent).componentInstance;
	}

	beforeEach(() => {
		vi.clearAllMocks();
		vm.set(buildVm());
		TestBed.configureTestingModule({
			providers: [
				{ provide: PermissionsRolesFacade, useValue: facade },
				{ provide: CapabilityScopesFacade, useValue: { scopes: signal(new Map()), load: vi.fn() } },
				{
					provide: ActivatedRoute,
					useValue: { queryParamMap: of(convertToParamMap({})), snapshot: { queryParamMap: convertToParamMap({}) } },
				},
			],
		});
		TestBed.overrideComponent(PermissionsRolesComponent, {
			set: { template: '', imports: [], providers: [{ provide: UnsavedChangesPromptService, useValue: prompt }] },
		});
	});

	describe('hasPendingChanges', () => {
		it('is false without a draft and true with one', () => {
			const component = create();
			expect(component.hasPendingChanges()).toBe(false);

			vm.set(buildVm({ dirtyCount: 2 }));
			expect(component.hasPendingChanges()).toBe(true);
		});
	});

	describe('confirmLeave', () => {
		it('lets the user go without asking when there is no draft', async () => {
			const component = create();

			await expect(component.confirmLeave()).resolves.toBe(true);
			expect(prompt.confirmProceed).not.toHaveBeenCalled();
		});

		it('asks with the draft count and role, offering save while the role keeps capabilities', async () => {
			prompt.confirmProceed.mockResolvedValue(false);
			vm.set(buildVm({ dirtyCount: 2 }));
			const component = create();

			await expect(component.confirmLeave()).resolves.toBe(false);

			const options = prompt.confirmProceed.mock.calls[0][0];
			expect(options.message).toContain('2 cambios sin guardar');
			expect(options.message).toContain('Director');
			expect(options.canSave).toBe(true);
		});

		it('does not offer save when the draft leaves the role without capabilities', async () => {
			prompt.confirmProceed.mockResolvedValue(false);
			vm.set(buildVm({ dirtyCount: 2, selectedCapIds: [] }));
			const component = create();

			await component.confirmLeave();

			expect(prompt.confirmProceed.mock.calls[0][0].canSave).toBe(false);
		});

		it('resolves the save callback with the server outcome', async () => {
			prompt.confirmProceed.mockResolvedValue(true);
			facade.saveCapabilities.mockImplementation((done: (saved: boolean) => void) => done(false));
			vm.set(buildVm({ dirtyCount: 1 }));
			const component = create();

			await component.confirmLeave();
			const saved = await prompt.confirmProceed.mock.calls[0][0].save();

			expect(saved).toBe(false);
			expect(component.saving()).toBe(false);
		});
	});

	describe('selectRole', () => {
		it('switches directly when there is no draft', async () => {
			const component = create();

			await component.selectRole(profesor);

			expect(prompt.confirmProceed).not.toHaveBeenCalled();
			expect(facade.selectRole).toHaveBeenCalledWith(profesor);
		});

		it('does nothing when the role is already selected', async () => {
			vm.set(buildVm({ dirtyCount: 1 }));
			const component = create();

			await component.selectRole(director);

			expect(prompt.confirmProceed).not.toHaveBeenCalled();
			expect(facade.selectRole).not.toHaveBeenCalled();
		});

		it('keeps the draft and the current role when the user stays', async () => {
			prompt.confirmProceed.mockResolvedValue(false);
			vm.set(buildVm({ dirtyCount: 1 }));
			const component = create();

			await component.selectRole(profesor);

			expect(facade.discard).not.toHaveBeenCalled();
			expect(facade.selectRole).not.toHaveBeenCalled();
		});

		it('discards the draft and switches when the user agrees', async () => {
			prompt.confirmProceed.mockResolvedValue(true);
			vm.set(buildVm({ dirtyCount: 1 }));
			const component = create();

			await component.selectRole(profesor);

			expect(facade.discard).toHaveBeenCalledOnce();
			expect(facade.selectRole).toHaveBeenCalledWith(profesor);
		});
	});

	describe('beforeunload', () => {
		it('blocks closing the tab only with a draft', () => {
			create();

			const clean = new Event('beforeunload', { cancelable: true });
			window.dispatchEvent(clean);
			expect(clean.defaultPrevented).toBe(false);

			vm.set(buildVm({ dirtyCount: 1 }));
			const dirty = new Event('beforeunload', { cancelable: true });
			window.dispatchEvent(dirty);
			expect(dirty.defaultPrevented).toBe(true);
		});
	});
});
