// #region Imports
import { environment } from '@config/environment';
import { UserRole } from '@core/services/auth';
import { ModuloId, MODULO_IDS } from '@shared/constants';

import { isMonitoreoItemReachable, type MenuRouteAccess } from './intranet-menu-access';
import type { MenuItemDef } from './intranet-menu.config';
import { compareByOrder } from './intranet-menu-order';
// #endregion

// #region Slug y ruta del hub genérico
/**
 * Hub genérico de sección: `/intranet/hub/:modulo/:grupo`.
 *
 * `:modulo` = `ModuloId` (estable, de `MODULO_IDS`). `:grupo` = slug del `group.label` en MENU_ITEMS
 * (minúsculas, sin tildes, espacios -> guiones): "Mi Aula" -> `mi-aula`, "Diagnóstico" -> `diagnostico`.
 * Renombrar un `group.label` cambia su slug (y rompe bookmarks): hacerlo es un cambio consciente.
 */
export const HUB_ROUTE_PREFIX = '/intranet/hub';

export function slugifyGroupLabel(label: string): string {
	return label
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

export function buildHubRoute(moduloId: ModuloId, groupLabel: string): string {
	return `${HUB_ROUTE_PREFIX}/${moduloId}/${slugifyGroupLabel(groupLabel)}`;
}

/** Extrae `{ moduloId, slug }` de una URL de hub genérico; `null` si la URL no es un hub. */
export function parseHubUrl(url: string): { moduloId: ModuloId; slug: string } | null {
	const [path] = url.split(/[?#]/);
	const match = new RegExp(`^${HUB_ROUTE_PREFIX}/([^/]+)/([^/]+)/?$`).exec(path);
	if (!match) return null;
	const moduloId = MODULO_IDS.find((id) => id === match[1]);
	return moduloId ? { moduloId, slug: match[2] } : null;
}

/**
 * Grupos que ya tienen hub propio (con su landing real): el menú apunta ahí en vez de al hub genérico.
 * Clave `${moduloId}|${group.label}`; el valor es la ruta del hub propio. Solo se usa si el usuario
 * puede abrir esa ruta (el grupo contiene un item con esa `route`); si no, cae al hub genérico.
 */
const OWN_HUBS: Record<string, string> = {
	'administrador|Monitoreo': '/intranet/admin/monitoreo',
	'administrador|Permisos': '/intranet/admin/permisos',
};

/** Ruta a la que apunta el grupo en el menú: su hub propio si existe y es alcanzable, si no el genérico. */
export function resolveGroupHubRoute(moduloId: ModuloId, groupLabel: string, groupItems: readonly MenuItemDef[]): string {
	const own = OWN_HUBS[`${moduloId}|${groupLabel}`];
	if (own && groupItems.some((i) => i.route === own)) return own;
	return buildHubRoute(moduloId, groupLabel);
}
// #endregion

// #region Filtrado compartido (menú + hub)
export interface MenuFilterContext {
	userCapabilities: ReadonlySet<string>;
	rol?: UserRole;
	routeAccess?: MenuRouteAccess;
}

/**
 * Items visibles para el usuario: feature flag, capability, `soloParaRol` y alcance real de Monitoreo.
 * Fuente única del menú (`buildModuloMenus`) y de los hubs de sección. Sin capabilities cargadas
 * (`size === 0`) solo aplica feature flags (comportamiento previo del menú).
 */
export function filterMenuItems(items: readonly MenuItemDef[], ctx: MenuFilterContext): MenuItemDef[] {
	const enabled = items.filter((item) => !item.featureFlag || environment.features[item.featureFlag]);
	if (ctx.userCapabilities.size === 0) return enabled;
	return enabled.filter(
		(item) =>
			ctx.userCapabilities.has(item.capability) &&
			(!item.soloParaRol || (ctx.rol && item.soloParaRol.includes(ctx.rol))) &&
			isMonitoreoItemReachable(item, ctx.routeAccess),
	);
}
// #endregion

// #region Vista del hub de sección
export interface HubSection {
	/** `null` = páginas sin subgrupo (se muestran sin encabezado, primero). */
	label: string | null;
	icon: string | null;
	items: MenuItemDef[];
}

export interface SectionHubView {
	moduloId: ModuloId;
	groupLabel: string;
	groupIcon: string;
	slug: string;
	total: number;
	sections: HubSection[];
}

/**
 * Hub del grupo `slug` dentro de `moduloId`, con solo las páginas que el usuario puede abrir.
 * `null` si el grupo no existe o no le queda ninguna página (el hub entonces no se ofrece).
 */
export function buildSectionHub(
	moduloId: ModuloId,
	slug: string,
	allItems: readonly MenuItemDef[],
	ctx: MenuFilterContext,
): SectionHubView | null {
	const inGroup = allItems.filter(
		(i) => i.modulo === moduloId && i.group && slugifyGroupLabel(i.group.label) === slug,
	);
	const visible = filterMenuItems(inGroup, ctx).sort(compareByOrder);
	const group = visible[0]?.group;
	if (!group) return null;

	const direct: MenuItemDef[] = [];
	const bySubgroup = new Map<string, HubSection>();
	for (const item of visible) {
		const chain = item.subgroup ?? [];
		if (chain.length === 0) {
			direct.push(item);
			continue;
		}
		const key = chain.map((s) => s.label).join(' › ');
		const section = bySubgroup.get(key) ?? { label: key, icon: chain[chain.length - 1].icon, items: [] };
		section.items.push(item);
		bySubgroup.set(key, section);
	}

	const sections: HubSection[] = [];
	if (direct.length > 0) sections.push({ label: null, icon: null, items: direct });
	sections.push(...bySubgroup.values());

	return { moduloId, groupLabel: group.label, groupIcon: group.icon, slug, total: visible.length, sections };
}
// #endregion
