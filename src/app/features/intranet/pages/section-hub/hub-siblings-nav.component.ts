// #region Imports
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { UserPermissionsService } from '@core/services/permissions';
import { MENU_ITEMS } from '@intranet-shared/config/intranet-menu.config';
import type { ModuloId } from '@shared/constants';

import { injectEffectiveRol } from './section-hub.access';
import { buildSiblingPills } from './hub-siblings';
// #endregion

/**
 * Fila de pills hacia los hubs hermanos del módulo (Académico · Asistencia · Pagos · Permisos…), alimentada
 * por `MENU_ITEMS`. Se oculta si el módulo tiene un solo grupo visible. Estándar compartido por todos los hubs.
 */
@Component({
	selector: 'app-hub-siblings-nav',
	standalone: true,
	imports: [RouterLink],
	template: `
		@if (pills().length > 1) {
			<nav class="areas" [attr.aria-label]="'Secciones de ' + moduloId()">
				@for (pill of pills(); track pill.route) {
					<a
						class="area"
						[routerLink]="pill.route"
						[class.area--active]="pill.active"
						[attr.aria-current]="pill.active ? 'page' : null"
						data-info-anchor="tab-switch"
					>
						{{ pill.label }}
					</a>
				}
			</nav>
		}
	`,
	styleUrl: './hub-siblings-nav.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HubSiblingsNavComponent {
	private readonly perms = inject(UserPermissionsService);
	private readonly rol = injectEffectiveRol();

	readonly moduloId = input.required<ModuloId>();
	/** Slug del grupo actual (`slugifyGroupLabel(group.label)`). */
	readonly activeSlug = input.required<string>();

	readonly pills = computed(() => {
		this.perms.loaded();
		return buildSiblingPills(this.moduloId(), this.activeSlug(), MENU_ITEMS, {
			userCapabilities: this.perms.userCapabilities(),
			rol: this.rol(),
			routeAccess: this.perms,
		});
	});
}
