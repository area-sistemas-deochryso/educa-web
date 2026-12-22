import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import { UserPermissionsService } from '@core/services';
import { SkeletonLoaderComponent } from '@shared/components';

import { HubWidgetsFacade } from './hub-widgets.facade';
import { ChartBarsComponent, ChartDonutComponent } from './charts';
import { AYUDA_BANDEJA_ROUTE, AyudaHubSummary, buildAyudaSummary } from './ayuda-hub-widget.logic';

const AYUDA_TICKET_API_MANAGE = 'AYUDA_TICKET_API_MANAGE';

/**
 * Widget del hub «Ayuda»: KPIs de la bandeja de tickets y los más antiguos sin resolver.
 * Una sola carga al entrar (sin polling); si falla o no hay capability, no se muestra.
 * El DTO no expone asignación, por eso no hay KPI «sin asignar».
 */
@Component({
	selector: 'app-ayuda-hub-widget',
	standalone: true,
	imports: [RouterLink, SkeletonLoaderComponent, ChartBarsComponent, ChartDonutComponent],
	templateUrl: './ayuda-hub-widget.component.html',
	styleUrl: './ayuda-hub-widget.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AyudaHubWidgetComponent implements OnInit {
	private readonly hubData = inject(HubWidgetsFacade);
	private readonly destroyRef = inject(DestroyRef);
	private readonly permissions = inject(UserPermissionsService);

	protected readonly bandejaRoute = AYUDA_BANDEJA_ROUTE;
	protected readonly canAccess = this.permissions.hasCapability(AYUDA_TICKET_API_MANAGE);

	protected readonly loading = signal(true);
	protected readonly summary = signal<AyudaHubSummary | null>(null);
	protected readonly visible = computed(() => this.canAccess && (this.loading() || this.summary() !== null));

	ngOnInit(): void {
		this.load();
	}

	/** El botón refrescar pasa `force`; la carga inicial reutiliza la caché del hub. */
	protected load(force = false): void {
		if (!this.canAccess) {
			this.loading.set(false);
			return;
		}
		this.hubData
			.getCachedTicketsBandeja(force)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (tickets) => {
					this.summary.set(buildAyudaSummary(tickets));
					this.loading.set(false);
				},
				error: () => {
					this.summary.set(null);
					this.loading.set(false);
				},
			});
	}
}
