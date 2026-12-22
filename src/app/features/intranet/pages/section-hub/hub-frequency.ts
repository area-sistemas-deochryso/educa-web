// #region Imports
import type { HubSection, SectionHubView } from '@intranet-shared/config/intranet-menu-hubs';
import type { MenuItemDef } from '@intranet-shared/config/intranet-menu.config';
// #endregion

/** Subgrupos que, por definición, son de preparación/configuración (se mapean a «ocasional»). */
const OCCASIONAL_SUBGROUPS: ReadonlySet<string> = new Set(['Configuración']);

export interface HubFrequencySplit {
	daily: HubSection[];
	occasional: HubSection[];
}

function isOccasional(item: MenuItemDef, section: HubSection): boolean {
	return item.frequency === 'occasional' || (section.label !== null && OCCASIONAL_SUBGROUPS.has(section.label));
}

/**
 * Parte las secciones del hub en «Cada día» y «Ocasional / preparación» según `MenuItemDef.frequency`
 * (default `daily`). Conserva el agrupado por subgrupo y no duplica secciones: cada item cae en un solo lado.
 */
export function splitHubByFrequency(hub: SectionHubView | null): HubFrequencySplit {
	const daily: HubSection[] = [];
	const occasional: HubSection[] = [];
	for (const section of hub?.sections ?? []) {
		const dailyItems = section.items.filter((i) => !isOccasional(i, section));
		const occasionalItems = section.items.filter((i) => isOccasional(i, section));
		if (dailyItems.length > 0) daily.push({ ...section, items: dailyItems });
		if (occasionalItems.length > 0) occasional.push({ ...section, items: occasionalItems });
	}
	return { daily, occasional };
}
