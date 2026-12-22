// #region Imports
import type { NavMenuItem } from '@intranet-shared/components/layout/intranet-layout/components';
import type { UserRole } from '@core/services/auth';
import type { ModuloId } from '@shared/constants';
import type { MenuItemDef } from './intranet-menu.config';
import { resolveGroupHubRoute } from './intranet-menu-hubs';
import { compareByOrder, compareGroupLabels } from './intranet-menu-order';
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
		...(item.aliases ? { aliases: item.aliases } : {}),
		...(badge ? { badge } : {}),
	};
}

/**
 * Arma los hijos de un grupo, anidando tantos niveles como indique `subgroup` (una cadena de
 * `{label, icon}` por item — `depth` recorre esa cadena). Items sin más niveles a ese `depth`
 * quedan como hoja; los que comparten el label del nivel actual se agrupan en un submenú y
 * siguen recursando para el próximo nivel. Orden: por `order` del item (sin `order`, el de
 * declaración); cada submenú ocupa la posición de su primer item.
 */
function groupChildren(
	groupedItems: MenuItemDef[],
	depth = 0,
	badgesByRoute?: Record<string, number>,
): NavMenuItem[] {
	const children: NavMenuItem[] = [];
	const subgroups = new Map<string, { icon: string; items: MenuItemDef[] }>();
	const placeholders = new Map<string, NavMenuItem>();

	for (const item of [...groupedItems].sort(compareByOrder)) {
		const level = item.subgroup?.[depth];
		if (!level) {
			children.push(toLeaf(item, badgesByRoute));
			continue;
		}
		const existing = subgroups.get(level.label);
		if (existing) {
			existing.items.push(item);
			continue;
		}
		subgroups.set(level.label, { icon: level.icon, items: [item] });
		const node: NavMenuItem = { label: level.label, icon: level.icon, children: [] };
		placeholders.set(level.label, node);
		children.push(node);
	}

	for (const [label, { items: subItems }] of subgroups) {
		const node = placeholders.get(label);
		if (node) node.children = groupChildren(subItems, depth + 1, badgesByRoute);
	}
	return children;
}

/**
 * Agrupa items por `group.label` en NavMenuItem con children. Items sin group quedan flat.
 * El orden final de primer nivel sale de `intranet-menu-order.ts` (uso diario primero, técnico al
 * final; por rol). `'inicio'` preserva el orden de declaración de `MENU_ITEMS` (Inicio, Ayuda) —
 * brief 485, "Ayuda" debe salir justo después de "Inicio".
 */
export function groupItems(
	items: MenuItemDef[],
	moduloId?: ModuloId,
	badgesByRoute?: Record<string, number>,
	rol?: UserRole,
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

	const compare = compareGroupLabels(moduloId, rol);
	return result.sort((a, b) => compare(a.label, b.label));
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
	rol?: UserRole,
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

	const compare = compareGroupLabels(moduloId, rol);
	return result.sort((a, b) => compare(a.label, b.label));
}
// #endregion
