// #region Imports
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AccessDeniedService, UserPermissionsService } from '@core/services/permissions';
import { AuthService, type UserRole } from '@core/services/auth';
import { ViewAsContextService } from '@core/services/view-as';
import { MENU_ITEMS } from '@intranet-shared/config/intranet-menu.config';
import { buildSectionHub, type SectionHubView } from '@intranet-shared/config/intranet-menu-hubs';
import { MODULO_IDS, ModuloId } from '@shared/constants';
// #endregion

// #region Reglas de acceso
export function asModuloId(value: string | null | undefined): ModuloId | null {
	return MODULO_IDS.find((id) => id === value) ?? null;
}

/**
 * Rol que gobierna el menú: el impersonado ("Ver como") si hay uno, si no el real. Mismo criterio que el layout,
 * para que el hub ofrezca exactamente las páginas que el menú ofrecería.
 */
export function injectEffectiveRol(): () => UserRole | undefined {
	const viewAs = inject(ViewAsContextService);
	const auth = inject(AuthService);
	return () => viewAs.activeContext()?.rol ?? auth.currentUser?.rol;
}

/** Hub del grupo para el usuario actual; `null` si no existe o no le queda ninguna página. */
export function resolveSectionHub(
	perms: Pick<UserPermissionsService, 'userCapabilities' | 'tienePermiso'>,
	rol: UserRole | undefined,
	moduloParam: string | null | undefined,
	slug: string | null | undefined,
): SectionHubView | null {
	const moduloId = asModuloId(moduloParam);
	if (!moduloId || !slug) return null;
	return buildSectionHub(moduloId, slug, MENU_ITEMS, {
		userCapabilities: perms.userCapabilities(),
		rol,
		routeAccess: perms,
	});
}

/**
 * El hub es accesible si el usuario puede abrir al menos una página del grupo (misma regla que el menú).
 * No siembra `CAP_Ruta`: la ruta declara `permissionPath: 'intranet'` solo para pasar `permissionsGuard`,
 * y la autorización real la decide este guard. Sin páginas -> «acceso denegado», como el guard de Monitoreo.
 */
export const sectionHubGuard: CanActivateFn = async (route) => {
	const perms = inject(UserPermissionsService);
	const router = inject(Router);
	const accessDenied = inject(AccessDeniedService);
	const rol = injectEffectiveRol();

	await perms.ensurePermisosLoaded();

	const modulo = route.paramMap.get('modulo');
	const slug = route.paramMap.get('grupo');
	if (resolveSectionHub(perms, rol(), modulo, slug)) return true;

	accessDenied.show(`intranet/hub/${modulo ?? ''}/${slug ?? ''}`);
	return router.createUrlTree(['/intranet']);
};
// #endregion
