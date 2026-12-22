// #region Imports
import { NgComponentOutlet, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, from, of, switchMap } from 'rxjs';

import { UserPermissionsService } from '@core/services/permissions';
import { PageContainerComponent } from '@shared/components';

import { HubHeroComponent } from './hub-hero/hub-hero.component';
import { splitHubByFrequency } from './hub-frequency';
import { HubSiblingsNavComponent } from './hub-siblings-nav.component';
import { DEFAULT_HUB_THEME, hubThemeKey, resolveHubPrimaryAction, resolveHubTheme } from './hub-themes';
import { HUB_WIDGETS } from './hub-widgets.registry';
import { injectEffectiveRol, resolveSectionHub } from './section-hub.access';
import { buildHubConclusion } from './section-hub.summary';
// #endregion

/**
 * Hub genérico de una sección del menú (`/intranet/hub/:modulo/:grupo`). Dirigido por datos desde
 * `MENU_ITEMS` (SSOT): no mantiene catálogo propio. Hero con acción principal, widget opcional (lazy)
 * y tarjetas por página divididas en «Cada día» y «Ocasional / preparación».
 */
@Component({
	selector: 'app-section-hub',
	standalone: true,
	imports: [RouterLink, NgComponentOutlet, NgTemplateOutlet, PageContainerComponent, HubSiblingsNavComponent, HubHeroComponent],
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

	protected readonly theme = computed(() => {
		const h = this.hub();
		return h ? resolveHubTheme(h.moduloId, h.groupLabel) : DEFAULT_HUB_THEME;
	});
	protected readonly heroTitle = computed(() =>
		this.theme() === DEFAULT_HUB_THEME ? (this.hub()?.groupLabel ?? 'Sección') : this.theme().title,
	);
	protected readonly primaryAction = computed(() => resolveHubPrimaryAction(this.theme(), this.hub()));
	protected readonly heroMeta = computed(() => {
		const c = this.conclusion();
		return c.explanation ? `${c.conclusion} ${c.explanation}` : c.conclusion;
	});
	protected readonly frequency = computed(() => splitHubByFrequency(this.hub()));

	/** Widget lazy del hub (si el registro lo declara); `null` mientras carga, si no hay o si falla la carga. */
	protected readonly widget = toSignal(
		toObservable(
			computed(() => {
				const h = this.hub();
				return h ? hubThemeKey(h.moduloId, h.groupLabel) : null;
			}),
		).pipe(
			switchMap((key) => {
				const loader = key ? HUB_WIDGETS[key] : undefined;
				return loader ? from(loader()).pipe(catchError(() => of(null))) : of(null);
			}),
		),
		{ initialValue: null },
	);
}
