// #region Imports
import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { environment } from '@config/environment';
import { UserPermissionsService } from '@core/services';
import { ConclusionBlockComponent, PageContainerComponent, ToneChipComponent } from '@shared/components';

import { HubHeroComponent } from '../../section-hub/hub-hero/hub-hero.component';
import { HubSiblingsNavComponent } from '../../section-hub/hub-siblings-nav.component';
import { type HubPrimaryAction, resolveHubTheme } from '../../section-hub/hub-themes';
import { EmailMonitoreoFacade } from '../email-outbox-dashboard-dia/services';
import { EmailDeferFailBannerComponent } from '../email-outbox-shared';
import { DomainId } from './models/monitoreo-hub-badges.models';
import { openableTiles } from './monitoreo-access';
import { DOMAINS, DomainTile } from './monitoreo-hub.catalog';
import { buildConclusion, buildIndicators } from './monitoreo-hub.summary';
import { MonitoreoHubBadgesFacade } from './services/monitoreo-hub-badges.facade';
import { MonitoreoNavComponent } from './shells/monitoreo-nav.component';
// #endregion

// #region Types — locales del componente
interface HubDomain {
	id: DomainId;
	tiles: DomainTile[];
}
// #endregion

@Component({
	selector: 'app-monitoreo-hub',
	standalone: true,
	imports: [
		RouterLink,
		EmailDeferFailBannerComponent,
		ConclusionBlockComponent,
		PageContainerComponent,
		ToneChipComponent,
		MonitoreoNavComponent,
		HubSiblingsNavComponent,
		HubHeroComponent,
	],
	templateUrl: './monitoreo-hub.component.html',
	styleUrl: './monitoreo-hub.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MonitoreoHubComponent {
	// #region Dependencies
	private readonly userPermisos = inject(UserPermissionsService);
	private readonly emailMonitoreo = inject(EmailMonitoreoFacade);
	private readonly badgesFacade = inject(MonitoreoHubBadgesFacade);
	private readonly destroyRef = inject(DestroyRef);
	// #endregion

	readonly badgesLoading = this.badgesFacade.loading;
	protected readonly theme = resolveHubTheme('administrador', 'Monitoreo');

	// #region Refresh timestamp
	private readonly _now = signal(Date.now());
	readonly lastRefreshAt = signal(Date.now());

	readonly timeSinceRefresh = computed(() => {
		const minutes = Math.floor((this._now() - this.lastRefreshAt()) / 60_000);
		if (minutes < 1) return 'recién actualizado';
		if (minutes < 60) return `actualizado hace ${minutes} min`;
		return `actualizado hace ${Math.floor(minutes / 60)} h ${minutes % 60} min`;
	});
	// #endregion

	constructor() {
		this.emailMonitoreo.loadDeferFailStatus();
		void this.badgesFacade.loadAll();

		const intervalId = setInterval(() => this._now.set(Date.now()), 30_000);
		this.destroyRef.onDestroy(() => clearInterval(intervalId));
	}

	// #region Derivados
	/** Acción principal del hero: Errores si el usuario puede abrirlo; si no, la Bandeja de correos. */
	readonly primaryAction = computed<HubPrimaryAction | null>(() => {
		const tiles = this.domains().flatMap((d) => d.tiles);
		const tile =
			tiles.find((t) => t.route === this.theme.primaryRoute) ??
			tiles.find((t) => t.route === '/intranet/admin/monitoreo/correos/bandeja');
		return tile ? { label: tile.label, route: tile.route } : null;
	});

	/** Solo las páginas que este usuario puede abrir. */
	readonly domains = computed<HubDomain[]>(() => {
		this.userPermisos.loaded();
		return DOMAINS.map(({ id }) => ({
			id,
			tiles: openableTiles(this.userPermisos, id),
		})).filter((d) => d.tiles.length > 0);
	});

	private readonly indicators = computed(() =>
		buildIndicators(
			this.domains().flatMap((d) => d.tiles),
			this.badgesFacade.badges(),
			this.badgesFacade.extras(),
			{ showHourlyCount: !environment.features.emailDeferAlerts },
		),
	);

	readonly conclusion = computed(() => buildConclusion(this.indicators(), this.badgesLoading()));

	readonly pending = computed(() => this.indicators().filter((i) => i.level === 'critical' || i.level === 'warn'));
	readonly inOrder = computed(() => this.indicators().filter((i) => i.level === 'ok'));
	readonly noData = computed(() =>
		this.badgesLoading() ? [] : this.indicators().filter((i) => i.level === 'unknown'),
	);
	// #endregion

	// #region Acciones
	refreshBadges(): void {
		void this.badgesFacade.refresh();
		this.lastRefreshAt.set(Date.now());
		this._now.set(Date.now());
	}
	// #endregion
}
