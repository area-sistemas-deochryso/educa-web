// #region Imports
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs/operators';

import { PageHeaderComponent } from '@intranet-shared/components';

import { HubSiblingsNavComponent } from '@features/intranet/pages/section-hub';
import { PagosNavBadgesFacade } from './pagos-nav-badges.facade';
import { PagosScreen, SCREEN_HEADERS } from './pagos-nav.config';
import { PagosNavComponent } from './pagos-nav.component';
// #endregion

/**
 * Shell del módulo Pagos: una ruta hija real por pantalla, navegadas desde un menú lateral (`PagosNavComponent`).
 * Todas heredan `permissionPath: 'intranet/admin/pagos'` desde `intranet.routes.ts`.
 */
@Component({
	selector: 'app-pagos-shell',
	standalone: true,
	imports: [RouterOutlet, PageHeaderComponent, PagosNavComponent, HubSiblingsNavComponent],
	templateUrl: './pagos-shell.component.html',
	styleUrl: './pagos-shell.component.scss',
	providers: [PagosNavBadgesFacade],
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PagosShellComponent {
	private readonly route = inject(ActivatedRoute);
	private readonly router = inject(Router);
	protected readonly navBadges = inject(PagosNavBadgesFacade).badges;

	/** La pantalla de la ruta vigente: cambia solo cuando una navegación termina, nunca si se cancela. */
	readonly currentScreen = toSignal(
		this.router.events.pipe(
			filter((e) => e instanceof NavigationEnd),
			map(() => this.resolveCurrentScreen()),
		),
		{ initialValue: this.resolveCurrentScreen() },
	);

	readonly header = computed(() => SCREEN_HEADERS[this.currentScreen()] ?? SCREEN_HEADERS.panel);

	private resolveCurrentScreen(): PagosScreen {
		return (this.route.firstChild?.snapshot?.url?.[0]?.path ?? 'panel') as PagosScreen;
	}
}
