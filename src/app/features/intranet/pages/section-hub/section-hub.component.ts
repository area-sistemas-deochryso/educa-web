// #region Imports
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { UserPermissionsService } from '@core/services/permissions';
import { MENU_ITEMS } from '@intranet-shared/config/intranet-menu.config';
import {
	filterMenuItems,
	resolveGroupHubRoute,
	slugifyGroupLabel,
} from '@intranet-shared/config/intranet-menu-hubs';
import { ConclusionBlockComponent, PageContainerComponent } from '@shared/components';

import { asModuloId, injectEffectiveRol, resolveSectionHub } from './section-hub.access';
import { buildHubConclusion } from './section-hub.summary';
// #endregion

interface SiblingPill {
	label: string;
	route: string;
	active: boolean;
}

/**
 * Hub genérico de una sección del menú (`/intranet/hub/:modulo/:grupo`). Dirigido por datos desde
 * `MENU_ITEMS` (SSOT): no mantiene catálogo propio. Conclusión primero, luego tarjetas por página.
 */
@Component({
	selector: 'app-section-hub',
	standalone: true,
	imports: [RouterLink, ConclusionBlockComponent, PageContainerComponent],
	templateUrl: './section-hub.component.html',
	styleUrl: './section-hub.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SectionHubComponent {
	// #region Dependencies
	private readonly perms = inject(UserPermissionsService);
	private readonly rol = injectEffectiveRol();
	private readonly params = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
	// #endregion

	/** Hub del grupo: solo las páginas que el usuario puede abrir. `null` si ya no queda ninguna. */
	readonly hub = computed(() => {
		this.perms.loaded();
		const params = this.params();
		return resolveSectionHub(this.perms, this.rol(), params.get('modulo'), params.get('grupo'));
	});

	readonly conclusion = computed(() => buildHubConclusion(this.hub()));

	/** Pills hacia los demás hubs del mismo módulo (misma regla de filtrado que el menú). */
	readonly siblings = computed((): SiblingPill[] => {
		this.perms.loaded();
		const current = this.hub();
		const moduloId = asModuloId(this.params().get('modulo'));
		if (!current || !moduloId) return [];
		const visible = filterMenuItems(
			MENU_ITEMS.filter((i) => i.modulo === moduloId && i.group),
			{ userCapabilities: this.perms.userCapabilities(), rol: this.rol(), routeAccess: this.perms },
		);
		const byGroup = new Map<string, typeof visible>();
		for (const item of visible) {
			const label = item.group?.label ?? '';
			byGroup.set(label, [...(byGroup.get(label) ?? []), item]);
		}
		return [...byGroup.entries()]
			.map(([label, items]) => ({
				label,
				route: resolveGroupHubRoute(moduloId, label, items),
				active: slugifyGroupLabel(label) === current.slug,
			}))
			.sort((a, b) => a.label.localeCompare(b.label, 'es'));
	});
}
