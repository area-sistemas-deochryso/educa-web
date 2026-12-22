// * Tests for PermissionsUsersComponent — aviso de cambios sin guardar (selección de usuario/rol, salida de ruta, beforeunload).
// #region Imports
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { UsuarioBusqueda } from '@core/services';
import { UnsavedChangesPromptService } from '@intranet-shared/services';

import { CapabilityScopesFacade } from '../permisos-hub';
import { PermissionsUsersComponent } from './permisos-usuarios.component';
import { PermissionsUsersDataFacade } from './services';
// #endregion

// #region Helpers
const ana = { id: 10, nombreCompleto: 'Ana Pérez' } as UsuarioBusqueda;
const luis = { id: 11, nombreCompleto: 'Luis Gómez' } as UsuarioBusqueda;

interface PromptOptions { canSave: boolean; save: () => Promise<boolean>; message: string }

function buildVm(overrides: Record<string, unknown> = {}) {
	return {
		loading: false,
		error: null,
		selectedUsuario: ana,
		selectedRolId: 4,
		overview: null,
		overrideSummary: { grants: 0, denies: 0, effective: 0 },
		pendingChanges: 0,
		roles: [],
		...overrides,
	};
}
// #endregion

describe('PermissionsUsersComponent unsaved changes', () => {
	const vm = signal(buildVm());
	const facade = {
		vm,
		loadCatalogAndMatrix: vi.fn(),
		refresh: vi.fn(),
		selectUsuario: vi.fn(),
		setSelectedRolId: vi.fn(),
		resetSelection: vi.fn(),
		saveOverrides: vi.fn(),
		discardChanges: vi.fn(),
	};
	const prompt = { confirmProceed: vi.fn<(opts: PromptOptions) => Promise<boolean>>() };

	function create(): PermissionsUsersComponent {
		return TestBed.createComponent(PermissionsUsersComponent).componentInstance;
	}

	beforeEach(() => {
		vi.clearAllMocks();
		vm.set(buildVm());
		TestBed.configureTestingModule({
			providers: [
				{ provide: PermissionsUsersDataFacade, useValue: facade },
				{ provide: CapabilityScopesFacade, useValue: { scopes: signal(new Map()), load: vi.fn() } },
			],
		});
		TestBed.overrideComponent(PermissionsUsersComponent, {
			set: { template: '', imports: [], providers: [{ provide: UnsavedChangesPromptService, useValue: prompt }] },
		});
	});

	describe('confirmLeave', () => {
		it('lets the user go without asking when there are no pending overrides', async () => {
			const component = create();

			expect(component.hasPendingChanges()).toBe(false);
			await expect(component.confirmLeave()).resolves.toBe(true);
			expect(prompt.confirmProceed).not.toHaveBeenCalled();
		});

		it('asks naming the user and offers save', async () => {
			prompt.confirmProceed.mockResolvedValue(false);
			vm.set(buildVm({ pendingChanges: 1 }));
			const component = create();

			expect(component.hasPendingChanges()).toBe(true);
			await expect(component.confirmLeave()).resolves.toBe(false);

			const options = prompt.confirmProceed.mock.calls[0][0];
			expect(options.message).toContain('un cambio sin guardar');
			expect(options.message).toContain('Ana Pérez');
			expect(options.canSave).toBe(true);
		});

		it('resolves the save callback with the server outcome', async () => {
			prompt.confirmProceed.mockResolvedValue(true);
			facade.saveOverrides.mockImplementation((done: (saved: boolean) => void) => done(true));
			vm.set(buildVm({ pendingChanges: 2 }));
			const component = create();

			await component.confirmLeave();
			const saved = await prompt.confirmProceed.mock.calls[0][0].save();

			expect(saved).toBe(true);
			expect(component.saving()).toBe(false);
		});
	});

	describe('selecting another user', () => {
		it('selects directly when nothing is pending', async () => {
			const component = create();

			await component.onSelectUsuario(luis);

			expect(prompt.confirmProceed).not.toHaveBeenCalled();
			expect(facade.selectUsuario).toHaveBeenCalledWith(luis);
		});

		it('ignores re-selecting the same user', async () => {
			vm.set(buildVm({ pendingChanges: 1 }));
			const component = create();

			await component.onSelectUsuario(ana);

			expect(prompt.confirmProceed).not.toHaveBeenCalled();
			expect(facade.selectUsuario).not.toHaveBeenCalled();
		});

		it('keeps the selection and recreates the controls when the user stays', async () => {
			prompt.confirmProceed.mockResolvedValue(false);
			vm.set(buildVm({ pendingChanges: 1 }));
			const component = create();
			const before = component.selectionResetKey();

			await component.onSelectUsuario(luis);

			expect(facade.selectUsuario).not.toHaveBeenCalled();
			expect(component.selectionResetKey()).toBe(before + 1);
		});

		it('switches when the user agrees to leave', async () => {
			prompt.confirmProceed.mockResolvedValue(true);
			vm.set(buildVm({ pendingChanges: 1 }));
			const component = create();

			await component.onSelectUsuario(luis);

			expect(facade.selectUsuario).toHaveBeenCalledWith(luis);
		});
	});

	describe('changing the role or clearing the selection', () => {
		it('does not change the role when the user stays', async () => {
			prompt.confirmProceed.mockResolvedValue(false);
			vm.set(buildVm({ pendingChanges: 1 }));
			const component = create();

			await component.onRolChange(5);

			expect(facade.setSelectedRolId).not.toHaveBeenCalled();
			expect(component.selectionResetKey()).toBe(1);
		});

		it('changes the role without asking when nothing is pending', async () => {
			const component = create();

			await component.onRolChange(5);

			expect(prompt.confirmProceed).not.toHaveBeenCalled();
			expect(facade.setSelectedRolId).toHaveBeenCalledWith(5);
		});

		it('does not clear the selection when the user stays', async () => {
			prompt.confirmProceed.mockResolvedValue(false);
			vm.set(buildVm({ pendingChanges: 1 }));
			const component = create();

			await component.resetSelection();

			expect(facade.resetSelection).not.toHaveBeenCalled();
		});

		it('clears the selection when the user agrees', async () => {
			prompt.confirmProceed.mockResolvedValue(true);
			vm.set(buildVm({ pendingChanges: 1 }));
			const component = create();

			await component.resetSelection();

			expect(facade.resetSelection).toHaveBeenCalledOnce();
		});
	});

	describe('beforeunload', () => {
		it('blocks closing the tab only with pending overrides', () => {
			create();

			const clean = new Event('beforeunload', { cancelable: true });
			window.dispatchEvent(clean);
			expect(clean.defaultPrevented).toBe(false);

			vm.set(buildVm({ pendingChanges: 1 }));
			const dirty = new Event('beforeunload', { cancelable: true });
			window.dispatchEvent(dirty);
			expect(dirty.defaultPrevented).toBe(true);
		});
	});
	describe('?usuario= deep link', () => {
		function createWithQuery(query: Record<string, string>): PermissionsUsersComponent {
			TestBed.overrideProvider(ActivatedRoute, { useValue: { snapshot: { queryParamMap: convertToParamMap(query) } } });
			const component = create();
			component.ngOnInit();
			return component;
		}

		it('selects the person and their role once the catalog brings the roles', () => {
			vm.set(buildVm({ selectedUsuario: null, selectedRolId: null }));
			createWithQuery({ usuario: '7', dni: '123', nombre: 'ANA', rol: 'Profesor' });

			expect(facade.selectUsuario).not.toHaveBeenCalled();
			vm.set(buildVm({ selectedUsuario: null, selectedRolId: null, roles: [{ label: 'Profesor', value: 5 }] }));
			TestBed.tick();

			expect(facade.selectUsuario).toHaveBeenCalledWith({ id: 7, nombreCompleto: 'ANA', rol: 'Profesor', dni: '123' });
			expect(facade.setSelectedRolId).toHaveBeenCalledWith(5);
		});

		it('ignores an invalid id', () => {
			vm.set(buildVm({ roles: [{ label: 'Profesor', value: 5 }] }));
			createWithQuery({ usuario: 'abc' });
			TestBed.tick();

			expect(facade.selectUsuario).not.toHaveBeenCalled();
		});
	});
});
