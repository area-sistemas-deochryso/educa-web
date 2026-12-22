// #region Imports
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { UserPermissionsService } from '@core/services/permissions';
import { ConclusionBlockComponent, PageContainerComponent } from '@shared/components';

import { HubSiblingsNavComponent } from './hub-siblings-nav.component';
import { injectEffectiveRol, resolveSectionHub } from './section-hub.access';
import { buildHubConclusion } from './section-hub.summary';
// #endregion

/**
 * Hub genérico de una sección del menú (`/intranet/hub/:modulo/:grupo`). Dirigido por datos desde
 * `MENU_ITEMS` (SSOT): no mantiene catálogo propio. Conclusión primero, luego tarjetas por página.
 */
@Component({
	selector: 'app-section-hub',
	standalone: true,
	imports: [RouterLink, ConclusionBlockComponent, PageContainerComponent, HubSiblingsNavComponent],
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
}
