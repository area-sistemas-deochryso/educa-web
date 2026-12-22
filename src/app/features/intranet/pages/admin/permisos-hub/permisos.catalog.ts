// #region Imports
import type { CapabilityCode } from '@shared/types';
// #endregion

// #region Tipos
export type PermisosSectionId = 'roles' | 'catalogo' | 'usuarios' | 'cuentas';

export interface PermisosSection {
	id: PermisosSectionId;
	label: string;
	icon: string;
	route: string;
	/** Misma `CAP_Ruta` que el guard evalúa para la ruta (ver `intranet.routes.ts`). */
	permissionPath: string;
	capability: CapabilityCode;
	description: string;
}
// #endregion

// #region Catálogo declarativo (SSOT de nav y tarjetas del hub)
/** Ruta que ya tienen los administradores de permisos: el hub y el catálogo la reusan (sin seed nuevo). */
export const PERMISOS_ROLES_PATH = 'intranet/admin/permisos/roles';
export const PERMISOS_USUARIOS_PATH = 'intranet/admin/permisos/usuarios';

export const PERMISOS_SECTIONS: readonly PermisosSection[] = [
	{
		id: 'roles',
		label: 'Roles',
		icon: 'pi pi-id-card',
		route: '/intranet/admin/permisos/roles',
		permissionPath: PERMISOS_ROLES_PATH,
		capability: 'PERMISOS_ROL_API_MANAGE',
		description: 'Qué puede hacer cada rol: edita sus capabilities.',
	},
	{
		id: 'catalogo',
		label: 'Catálogo',
		icon: 'pi pi-shield',
		route: '/intranet/admin/permisos/catalogo',
		permissionPath: PERMISOS_ROLES_PATH,
		capability: 'PERMISOS_ROL_API_MANAGE',
		description: 'Todas las capabilities del sistema: crea, edita y elimina.',
	},
	{
		id: 'usuarios',
		label: 'Usuarios',
		icon: 'pi pi-users',
		route: '/intranet/admin/permisos/usuarios',
		permissionPath: PERMISOS_USUARIOS_PATH,
		capability: 'PERMISOS_USUARIO_API_MANAGE',
		description: 'Excepciones por persona: concede o niega sobre lo que da su rol.',
	},
	{
		id: 'cuentas',
		label: 'Cuentas',
		icon: 'pi pi-user-edit',
		route: '/intranet/admin/usuarios',
		permissionPath: 'intranet/admin/usuarios',
		capability: 'USUARIOS_API_MANAGE',
		description: 'Crea y administra las cuentas de usuarios del sistema.',
	},
];
// #endregion
