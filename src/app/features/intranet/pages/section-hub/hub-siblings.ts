// #region Imports
import type { ModuloId } from '@shared/constants';

import type { MenuItemDef } from '@intranet-shared/config/intranet-menu.config';
import {
	filterMenuItems,
	resolveGroupHubRoute,
	slugifyGroupLabel,
	type MenuFilterContext,
} from '@intranet-shared/config/intranet-menu-hubs';
import { compareGroupLabels } from '@intranet-shared/config/intranet-menu-order';
// #endregion

export interface SiblingPill {
	label: string;
	route: string;
	active: boolean;
}

/**
 * Pills hacia los hubs hermanos de un módulo: un pill por grupo visible del menú (misma regla de filtrado
 * que el menú y el hub genérico). `activeSlug` marca el grupo actual. Mismo orden que el menú (`intranet-menu-order.ts`).
 */
export function buildSiblingPills(
	moduloId: ModuloId,
	activeSlug: string,
	items: readonly MenuItemDef[],
	ctx: MenuFilterContext,
): SiblingPill[] {
	const visible = filterMenuItems(
		items.filter((i) => i.modulo === moduloId && i.group),
		ctx,
	);
	const byGroup = new Map<string, MenuItemDef[]>();
	for (const item of visible) {
		const label = item.group?.label ?? '';
		byGroup.set(label, [...(byGroup.get(label) ?? []), item]);
	}
	const compare = compareGroupLabels(moduloId, ctx.rol);
	return [...byGroup.entries()]
		.map(([label, groupItems]) => ({
			label,
			route: resolveGroupHubRoute(moduloId, label, groupItems),
			active: slugifyGroupLabel(label) === activeSlug,
		}))
		.sort((a, b) => compare(a.label, b.label));
}
