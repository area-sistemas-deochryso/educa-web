// #region Imports
import type { NavMenuItem } from '@intranet-shared/components/layout/intranet-layout/components';
import type { ModuloId } from '@shared/constants';
import type { MenuItemDef } from './intranet-menu.config';
import { resolveGroupHubRoute } from './intranet-menu-hubs';
// #endregion

// #region Árbol del menú (hojas, grupos y hubs)
/** Suma los badges de las hojas del grupo para mostrarlos en su hub. */
function sumGroupBadges(groupItems: MenuItemDef[], badgesByRoute?: Record<string, number>): number {
	return groupItems.reduce((acc, item) => acc + (badgesByRoute?.[item.route] ?? 0), 0);
}

/** Nodo hoja: item navegable sin hijos. */
function toLeaf(item: MenuItemDef, badgesByRoute?: Record<string, number>): NavMenuItem {
	const badge = badgesByRoute?.[item.route];
	return {
		route: item.route,
		label: item.label,
		icon: item.icon,
		exact: item.exact,
		queryParams: item.queryParams,
		...(badge ? { badge } : {}),
	};
}

/**
 * Arma los hijos de un grupo, anidando tantos niveles como indique `subgroup` (una cadena de
 * `{label, icon}` por item — `depth` recorre esa cadena). Items sin más niveles a ese `depth`
 * quedan como hoja; los que comparten el label del nivel actual se agrupan en un submenú y
 * siguen recursando para el próximo nivel.
 */
function groupChildren(
	groupedItems: MenuItemDef[],
	depth = 0,
	badgesByRoute?: Record<string, number>,
): NavMenuItem[] {
	const flat: MenuItemDef[] = [];
	const subgroups = new Map<string, { icon: string; items: MenuItemDef[] }>();

	for (const item of groupedItems) {
		const level = item.subgroup?.[depth];
		if (level) {
			const existing = subgroups.get(level.label);
			if (existing) {
				existing.items.push(item);
			} else {
				subgroups.set(level.label, { icon: level.icon, items: [item] });
			}
		} else {
			flat.push(item);
		}
	}

	const children: NavMenuItem[] = flat.map((item) => toLeaf(item, badgesByRoute));
	for (const [label, { icon, items: subItems }] of subgroups) {
		children.push({ label, icon, children: groupChildren(subItems, depth + 1, badgesByRoute) });
	}

	return children.sort((a, b) => a.label.localeCompare(b.label, 'es'));
}

/**
 * Agrupa items por `group.label` en NavMenuItem con children. Items sin group quedan flat.
 * El orden final es alfabético, salvo para el módulo `'inicio'`: ahí se preserva el orden
 * de declaración de `MENU_ITEMS` (Inicio, Ayuda) — brief 485, "Ayuda" debe salir justo
 * después de "Inicio" en el module-selector (Ctrl+K) y el acordeón mobile, no antes por
 * orden alfabético.
 */
export function groupItems(
	items: MenuItemDef[],
	moduloId?: ModuloId,
	badgesByRoute?: Record<string, number>,
): NavMenuItem[] {
	const result: NavMenuItem[] = [];
	const groups = new Map<string, { icon: string; items: MenuItemDef[] }>();

	for (const item of items) {
		if (item.group) {
			const existing = groups.get(item.group.label);
			if (existing) {
				existing.items.push(item);
			} else {
				groups.set(item.group.label, { icon: item.group.icon, items: [item] });
			}
		} else {
			result.push(toLeaf(item, badgesByRoute));
		}
	}

	for (const [label, { icon, items: groupedItems }] of groups) {
		result.push({
			label,
			icon,
			children: groupChildren(groupedItems, 0, badgesByRoute),
		});
	}

	if (moduloId === 'inicio') return result;
	return result.sort((a, b) => a.label.localeCompare(b.label, 'es'));
}

/**
 * Menú solo-hubs: cada `group` pasa a ser UNA hoja que apunta a su hub (propio —Monitoreo, Permisos— o
 * el genérico `/intranet/hub/:modulo/:grupo`). Items sin group (Inicio, Ayuda, Videoconferencias...)
 * quedan como hojas. Mismo orden que `groupItems`.
 */
export function hubItems(
	items: MenuItemDef[],
	moduloId: ModuloId,
	badgesByRoute?: Record<string, number>,
): NavMenuItem[] {
	const result: NavMenuItem[] = [];
	const groups = new Map<string, { icon: string; items: MenuItemDef[] }>();

	for (const item of items) {
		if (!item.group) {
			result.push(toLeaf(item, badgesByRoute));
			continue;
		}
		const existing = groups.get(item.group.label);
		if (existing) existing.items.push(item);
		else groups.set(item.group.label, { icon: item.group.icon, items: [item] });
	}

	for (const [label, { icon, items: groupedItems }] of groups) {
		const badge = sumGroupBadges(groupedItems, badgesByRoute);
		result.push({
			route: resolveGroupHubRoute(moduloId, label, groupedItems),
			label,
			icon,
			...(badge ? { badge } : {}),
		});
	}

	if (moduloId === 'inicio') return result;
	return result.sort((a, b) => a.label.localeCompare(b.label, 'es'));
}
// #endregion
