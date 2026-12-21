// #region Imports
import type { SectionHubView } from '@intranet-shared/config/intranet-menu-hubs';
import type { ConclusionTone } from '@shared/components';
// #endregion

export interface HubConclusion {
	tone: ConclusionTone;
	eyebrow: string;
	conclusion: string;
	explanation: string | null;
}

/** Conclusión primero: cuántas páginas tiene disponibles el usuario en la sección. */
export function buildHubConclusion(hub: SectionHubView | null): HubConclusion {
	if (!hub) {
		return {
			tone: 'neutral',
			eyebrow: 'Sección',
			conclusion: 'No tienes páginas disponibles en esta sección.',
			explanation: null,
		};
	}
	const pages = hub.total === 1 ? '1 página disponible' : `${hub.total} páginas disponibles`;
	const areas = hub.sections.filter((s) => s.label !== null).length;
	return {
		tone: 'neutral',
		eyebrow: `${hub.groupLabel} · disponible para ti`,
		conclusion: `Tienes ${pages} en ${hub.groupLabel}.`,
		explanation: areas > 0 ? `Organizadas en ${areas === 1 ? '1 área' : `${areas} áreas`}.` : null,
	};
}
