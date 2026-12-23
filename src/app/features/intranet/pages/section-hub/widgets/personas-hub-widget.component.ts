import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';

import { UserPermissionsService } from '@core/services/permissions';
import { EduSkeleton } from '@edu-ui';
import { HubWidgetsFacade } from './hub-widgets.facade';
import { BlockIllustrationComponent, ChartBarsComponent, ChartDonutComponent } from './charts';
import { buildPersonasWidgetSummary, hasAnySource, type PersonasWidgetSummary } from './personas-hub-widget.logic';

const CAPABILITY_PERSONAS = 'USUARIOS_API_MANAGE';

/** Widget en vivo del hub «Personas»: KPIs, personas por rol y calidad de datos. Una carga al entrar; falla en silencio. */
@Component({
	selector: 'app-personas-hub-widget',
	standalone: true,
	imports: [RouterLink, EduSkeleton, ChartDonutComponent, ChartBarsComponent, BlockIllustrationComponent],
	templateUrl: './personas-hub-widget.component.html',
	styleUrl: './personas-hub-widget.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PersonasHubWidgetComponent implements OnInit {
	private readonly perms = inject(UserPermissionsService);
	private readonly hubData = inject(HubWidgetsFacade);
	private readonly destroyRef = inject(DestroyRef);

	protected readonly allowed = this.perms.hasCapability(CAPABILITY_PERSONAS);
	protected readonly loading = signal(this.allowed);
	private readonly summary = signal<PersonasWidgetSummary | null>(null);

	protected readonly kpis = computed(() => this.summary()?.kpis ?? []);
	protected readonly atencion = computed(() => this.summary()?.atencion ?? []);
	protected readonly charts = computed(() => this.summary()?.charts ?? null);
	/** Sin datos (todas las consultas fallaron) el widget se oculta. */
	protected readonly hasData = computed(() => this.summary() !== null);

	ngOnInit(): void {
		if (this.allowed) this.load();
	}

	protected load(force = false): void {
		this.loading.set(true);
		forkJoin({
			stats: this.hubData.getCachedUsuariosEstadisticas(force).pipe(catchError(() => of(null))),
			sinCorreoApoderado: this.hubData.getCachedSinCorreoApoderadoCount(force).pipe(catchError(() => of(null))),
			correosConFallo: this.hubData.getCachedAuditoriaCorreos(force).pipe(
				catchError(() => of(null)),
			),
		})
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe((raw) => {
				const sources = {
					stats: raw.stats ?? null,
					sinCorreoApoderado: typeof raw.sinCorreoApoderado === 'number' ? raw.sinCorreoApoderado : null,
					correosConFallo: Array.isArray(raw.correosConFallo) ? raw.correosConFallo.length : null,
				};
				this.summary.set(hasAnySource(sources) ? buildPersonasWidgetSummary(sources) : null);
				this.loading.set(false);
			});
	}
}
