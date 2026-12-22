import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';

import { formatDateLocalIso } from '@core/helpers';

import { UserPermissionsService } from '@core/services/permissions';
import type { PanelCobranza } from '@data/models';
import { EduSkeleton } from '@edu-ui';
import { HubWidgetsFacade } from './hub-widgets.facade';
import { ChartBarsComponent, ChartStackedBarComponent } from './charts';
import { mapAgingChart, mapAtencion, mapKpis, mapSituacionChart } from './pagos-hub-widget.logic';

const CAPABILITY_PAGOS = 'PAGOS_API_MANAGE';

/** Widget en vivo del hub «Pagos»: KPIs de cobranza y filas que requieren atención. Una carga al entrar; falla en silencio. */
@Component({
	selector: 'app-pagos-hub-widget',
	standalone: true,
	imports: [RouterLink, EduSkeleton, ChartStackedBarComponent, ChartBarsComponent],
	templateUrl: './pagos-hub-widget.component.html',
	styleUrl: './pagos-hub-widget.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PagosHubWidgetComponent implements OnInit {
	private readonly perms = inject(UserPermissionsService);
	private readonly hubData = inject(HubWidgetsFacade);
	private readonly destroyRef = inject(DestroyRef);

	protected readonly allowed = this.perms.hasCapability(CAPABILITY_PAGOS);
	protected readonly loading = signal(this.allowed);
	private readonly panel = signal<PanelCobranza | null>(null);
	private readonly fichas = signal<number | null>(null);

	protected readonly kpis = computed(() => {
		const p = this.panel();
		return p ? mapKpis(p) : [];
	});
	protected readonly situacion = computed(() => mapSituacionChart(this.panel()));
	protected readonly aging = computed(() => mapAgingChart(this.panel()));
	protected readonly atencion = computed(() => mapAtencion(this.panel(), this.fichas()));
	/** Sin ningún dato (todo falló o el año no tiene parámetros) el widget se oculta. */
	protected readonly hasData = computed(() => this.kpis().length > 0 || this.fichas() !== null);

	ngOnInit(): void {
		if (this.allowed) this.load();
	}

	/** El botón refrescar pasa `force`; la carga inicial reutiliza la caché del hub. */
	protected load(force = false): void {
		this.loading.set(true);
		forkJoin({
			panel: this.hubData.getCachedCobranzaPanel(formatDateLocalIso(new Date()), force).pipe(catchError(() => of(null))),
			fichas: this.hubData.getCachedFichasEnProceso(force).pipe(catchError(() => of(null))),
		})
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe(({ panel, fichas }) => {
				this.panel.set(panel);
				this.fichas.set(fichas ? fichas.total : null);
				this.loading.set(false);
			});
	}
}
