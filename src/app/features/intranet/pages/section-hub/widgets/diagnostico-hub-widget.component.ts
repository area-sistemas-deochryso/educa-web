import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Observable, catchError, forkJoin, of } from 'rxjs';

import { environment } from '@config/environment';
import { UserPermissionsService } from '@core/services/permissions';
import { EduSkeleton } from '@edu-ui';
import { BlockIllustrationComponent, ChartBarsComponent, ChartGaugeComponent } from './charts';
import {
	type DiagnosticoBlocking,
	type DiagnosticoQuery,
	type DiagnosticoRuntime,
	latencyGauge,
	mapAtencion,
	mapKpis,
	slowQueryBars,
	threadPoolGauge,
} from './diagnostico-hub-widget.logic';
import { HubWidgetsFacade } from './hub-widgets.facade';

const CAP_RUNTIME = 'SISTEMA_RUNTIME_HEALTH_API_VIEW';
const CAP_DB = 'SISTEMA_DB_DIAGNOSTICS_API_VIEW';

/** Widget del hub «Diagnóstico»: estado del runtime, bloqueos y consultas lentas de la BD. Una carga al entrar; falla en silencio. */
@Component({
	selector: 'app-diagnostico-hub-widget',
	standalone: true,
	imports: [RouterLink, EduSkeleton, ChartGaugeComponent, ChartBarsComponent, BlockIllustrationComponent],
	templateUrl: './diagnostico-hub-widget.component.html',
	// Mismo lenguaje visual que el widget de Pagos: se reutilizan sus estilos.
	styleUrls: ['./pagos-hub-widget.component.scss', './diagnostico-hub-widget.component.scss'],
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DiagnosticoHubWidgetComponent implements OnInit {
	private readonly perms = inject(UserPermissionsService);
	private readonly hubData = inject(HubWidgetsFacade);
	private readonly destroyRef = inject(DestroyRef);

	private readonly canRuntime = environment.features.runtimeHealth && this.perms.hasCapability(CAP_RUNTIME);
	private readonly canDb = environment.features.dbDiagnostics && this.perms.hasCapability(CAP_DB);

	protected readonly allowed = this.canRuntime || this.canDb;
	protected readonly loading = signal(this.allowed);
	private readonly runtime = signal<DiagnosticoRuntime | null>(null);
	private readonly blocking = signal<DiagnosticoBlocking[] | null>(null);
	private readonly queries = signal<DiagnosticoQuery[] | null>(null);

	protected readonly kpis = computed(() => mapKpis(this.runtime(), this.blocking(), this.queries()));
	protected readonly atencion = computed(() => mapAtencion(this.runtime(), this.blocking(), this.queries()));
	protected readonly threadGauge = computed(() => threadPoolGauge(this.runtime()));
	protected readonly latGauge = computed(() => latencyGauge(this.runtime()));
	protected readonly queryBars = computed(() => slowQueryBars(this.queries()));
	protected readonly hasCharts = computed(() => !!this.threadGauge() || !!this.latGauge() || this.queryBars().length > 0);
	/** Sin ninguna fuente disponible (todo falló) el widget se oculta. */
	protected readonly hasData = computed(() => this.kpis().length > 0);

	ngOnInit(): void {
		if (this.allowed) this.load();
	}

	/** `force` (botón refrescar) salta la caché de los hubs. */
	protected load(force = false): void {
		this.loading.set(true);
		const safe = <T>(source$: Observable<T>): Observable<T | null> => source$.pipe(catchError(() => of(null)));
		forkJoin({
			runtime: this.canRuntime ? safe(this.hubData.getRuntimeHealthSnapshot({ force })) : of(null),
			blocking: this.canDb ? safe(this.hubData.getActiveDbBlocking({ force })) : of(null),
			queries: this.canDb ? safe(this.hubData.getTopDbQueries(10, { force })) : of(null),
		})
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe((result) => {
				this.runtime.set(result.runtime);
				this.blocking.set(result.blocking);
				this.queries.set(result.queries);
				this.loading.set(false);
			});
	}
}
