import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';

import { UserPermissionsService } from '@core/services/permissions';
import { EduSkeleton } from '@edu-ui';
import { HubWidgetsFacade } from './hub-widgets.facade';
import { BlockIllustrationComponent, ChartDonutComponent, ChartProgressComponent } from './charts';
import { HEATMAP_STATE_TEXT, buildPermisosWidgetSummary, type PermisosWidgetSummary } from './permisos-hub-widget.logic';

const CAPABILITY_PERMISOS = 'PERMISOS_ROL_API_MANAGE';

/** Widget en vivo del hub «Permisos»: KPIs de la matriz de roles y filas que requieren atención. Una carga al entrar; falla en silencio. */
@Component({
	selector: 'app-permisos-hub-widget',
	standalone: true,
	imports: [RouterLink, EduSkeleton, ChartDonutComponent, ChartProgressComponent, BlockIllustrationComponent],
	templateUrl: './permisos-hub-widget.component.html',
	styleUrl: './permisos-hub-widget.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PermisosHubWidgetComponent implements OnInit {
	private readonly perms = inject(UserPermissionsService);
	private readonly hubData = inject(HubWidgetsFacade);
	private readonly destroyRef = inject(DestroyRef);

	protected readonly allowed = this.perms.hasCapability(CAPABILITY_PERMISOS);
	protected readonly loading = signal(this.allowed);
	private readonly summary = signal<PermisosWidgetSummary | null>(null);

	protected readonly kpis = computed(() => this.summary()?.kpis ?? []);
	protected readonly atencion = computed(() => this.summary()?.atencion ?? []);
	protected readonly charts = computed(() => this.summary()?.charts ?? null);
	protected readonly heatmapStateText = HEATMAP_STATE_TEXT;
	protected readonly heatmapSymbol = { full: '●', partial: '◐', none: '○' } as const;
	/** Sin datos (la carga falló) el widget se oculta. */
	protected readonly hasData = computed(() => this.summary() !== null);

	ngOnInit(): void {
		if (this.allowed) this.load();
	}

	protected load(force = false): void {
		this.loading.set(true);
		this.hubData
			.getCapabilityOverview({ force })
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: ({ catalog, matrix }) => {
					this.summary.set(buildPermisosWidgetSummary(catalog, matrix));
					this.loading.set(false);
				},
				error: () => {
					this.summary.set(null);
					this.loading.set(false);
				},
			});
	}
}
