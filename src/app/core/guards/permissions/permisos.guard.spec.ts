// * Tests for permissionsGuard — validates permission checks, path building, and redirect behavior.
// #region Imports
import { TestBed } from '@angular/core/testing';
import {
	ActivatedRouteSnapshot,
	provideRouter,
	RouterStateSnapshot,
	UrlSegment,
	UrlTree,
} from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { permissionsGuard } from './permisos.guard';
import { AuthService } from '@core/services/auth';
import { AccessDeniedService, UserPermissionsService } from '@core/services/permissions';

// #endregion

// #region Helpers

/** Build a minimal ActivatedRouteSnapshot chain for testing getFullPath. */
function buildRouteChain(...segments: string[][]): ActivatedRouteSnapshot {
	let parent: ActivatedRouteSnapshot | null = null;

	for (const segPaths of segments) {
		const route = {
			url: segPaths.map((p) => ({ path: p }) as UrlSegment),
			parent,
		} as ActivatedRouteSnapshot;
		parent = route;
	}

	if (!parent) {
		throw new Error('buildRouteChain requires at least one segment');
	}
	return parent;
}

// #endregion

/** Lets the test reassign members that the real service exposes as read-only. */
type Mutable<T> = { -readonly [K in keyof T]: T[K] };

// #region Tests
describe('permissionsGuard', () => {
	let authServiceMock: Mutable<Partial<AuthService>>;
	let userPermisosMock: Partial<UserPermissionsService>;
	let accessDeniedMock: Partial<AccessDeniedService>;

	beforeEach(() => {
		authServiceMock = { isAuthenticated: true, logout: vi.fn() };
		userPermisosMock = {
			ensurePermisosLoaded: vi.fn().mockResolvedValue(true),
			tienePermiso: vi.fn().mockReturnValue(true),
		};
		accessDeniedMock = { show: vi.fn() };

		TestBed.configureTestingModule({
			providers: [
				provideRouter([]),
				{ provide: AuthService, useValue: authServiceMock },
				{ provide: UserPermissionsService, useValue: userPermisosMock },
				{ provide: AccessDeniedService, useValue: accessDeniedMock },
			],
		});
	});

	// #region Not authenticated — pass through
	describe('not authenticated', () => {
		it('should return true and let authGuard handle it', async () => {
			authServiceMock.isAuthenticated = false;
			const route = buildRouteChain(['intranet'], ['admin']);

			const result = await TestBed.runInInjectionContext(() =>
				permissionsGuard(route, {} as RouterStateSnapshot),
			);

			expect(result).toBe(true);
			expect(userPermisosMock.ensurePermisosLoaded).not.toHaveBeenCalled();
		});
	});
	// #endregion

	// #region Permissions loaded — access granted
	describe('access granted', () => {
		it('should return true when user has permission for the route', async () => {
			(userPermisosMock.tienePermiso as ReturnType<typeof vi.fn>).mockReturnValue(true);
			const route = buildRouteChain(['intranet'], ['admin'], ['usuarios']);

			const result = await TestBed.runInInjectionContext(() =>
				permissionsGuard(route, {} as RouterStateSnapshot),
			);

			expect(result).toBe(true);
			expect(userPermisosMock.tienePermiso).toHaveBeenCalledWith('intranet/admin/usuarios');
		});
	});
	// #endregion

	// #region Permissions loaded — access denied
	describe('access denied', () => {
		it('should redirect to /intranet and show warning', async () => {
			(userPermisosMock.tienePermiso as ReturnType<typeof vi.fn>).mockReturnValue(false);
			const route = buildRouteChain(['intranet'], ['admin'], ['salones']);

			const result = await TestBed.runInInjectionContext(() =>
				permissionsGuard(route, {} as RouterStateSnapshot),
			);

			expect(result).toBeInstanceOf(UrlTree);
			expect((result as UrlTree).toString()).toBe('/intranet');
			expect(accessDeniedMock.show).toHaveBeenCalledWith('intranet/admin/salones');
		});
	});
	// #endregion

	// #region Permissions fail to load — force logout
	describe('permissions fail to load', () => {
		it('should logout and redirect to login when ensurePermisosLoaded returns false', async () => {
			(userPermisosMock.ensurePermisosLoaded as ReturnType<typeof vi.fn>).mockResolvedValue(
				false,
			);
			const route = buildRouteChain(['intranet'], ['admin']);

			const result = await TestBed.runInInjectionContext(() =>
				permissionsGuard(route, {} as RouterStateSnapshot),
			);

			expect(authServiceMock.logout).toHaveBeenCalled();
			expect(result).toBeInstanceOf(UrlTree);
			expect((result as UrlTree).toString()).toBe('/intranet/login');
		});
	});
	// #endregion

	// #region Full path building
	describe('full path building', () => {
		it('should build path from nested route segments', async () => {
			const route = buildRouteChain(['intranet'], ['profesor'], ['horarios']);

			await TestBed.runInInjectionContext(() =>
				permissionsGuard(route, {} as RouterStateSnapshot),
			);

			expect(userPermisosMock.tienePermiso).toHaveBeenCalledWith(
				'intranet/profesor/horarios',
			);
		});

		it('should handle single segment routes', async () => {
			const route = buildRouteChain(['intranet']);

			await TestBed.runInInjectionContext(() =>
				permissionsGuard(route, {} as RouterStateSnapshot),
			);

			expect(userPermisosMock.tienePermiso).toHaveBeenCalledWith('intranet');
		});

		it('should skip empty url segments in route chain', async () => {
			const route = buildRouteChain([], ['intranet'], [], ['admin']);

			await TestBed.runInInjectionContext(() =>
				permissionsGuard(route, {} as RouterStateSnapshot),
			);

			expect(userPermisosMock.tienePermiso).toHaveBeenCalledWith('intranet/admin');
		});
	});
	// #endregion
});
// #endregion
