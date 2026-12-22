import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { UserPermissionsService } from '@core/services/permissions';
import { EduSkeleton } from '@edu-ui';
import { MonitoreoHubBadgesFacade } from '../../admin/monitoreo/services/monitoreo-hub-badges.facade';
import { ChartBarsComponent, ChartDonutComponent } from './charts';
import {
	mapMonitoreoAtencion,
	mapMonitoreoCorreosChart,
	mapMonitoreoKpis,
	mapMonitoreoPendientesBars,
} from './monitoreo-hub-widget.logic';

const CAPABILITY_MONITOREO = 'MONITOREO_PAGE_VIEW';

/** Widget en vivo del hub «Monitoreo»: errores nuevos, correos por revisar y rate limit. Reusa los badges del hub; falla en silencio. */
@Component({
	selector: 'app-monitoreo-hub-widget',
	standalone: true,
	imports: [RouterLink, EduSkeleton, ChartBarsComponent, ChartDonutComponent],
	templateUrl: './monitoreo-hub-widget.component.html',
	styleUrl: './monitoreo-hub-widget.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MonitoreoHubWidgetComponent implements OnInit {
	private readonly perms = inject(UserPermissionsService);
	private readonly badgesFacade = inject(MonitoreoHubBadgesFacade);

	protected readonly allowed = this.perms.hasCapability(CAPABILITY_MONITOREO);
	protected readonly loading = signal(this.allowed);

	protected readonly kpis = computed(() => mapMonitoreoKpis(this.badgesFacade.badges()));
	protected readonly atencion = computed(() =>
		mapMonitoreoAtencion(this.badgesFacade.badges(), this.badgesFacade.extras()),
	);
	protected readonly correosChart = computed(() => mapMonitoreoCorreosChart(this.badgesFacade.extras()));
	protected readonly pendientesBars = computed(() => mapMonitoreoPendientesBars(this.badgesFacade.extras()));
	protected readonly hasCharts = computed(
		() => this.correosChart().segments.length > 0 || this.pendientesBars().length > 0,
	);
	/** Sin ninguna métrica (todo falló) el widget se oculta. */
	protected readonly hasData = computed(() => this.kpis().length > 0);

	ngOnInit(): void {
		if (this.allowed) void this.fetch(false);
	}

	protected load(): void {
		void this.fetch(true);
	}

	private async fetch(force: boolean): Promise<void> {
		this.loading.set(true);
		try {
			await this.badgesFacade.loadAll(force);
		} finally {
			this.loading.set(false);
		}
	}
}
