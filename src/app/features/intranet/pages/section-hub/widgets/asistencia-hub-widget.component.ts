import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';

import { formatDateLocalIso } from '@core/helpers';
import { UserPermissionsService } from '@core/services/permissions';
import type { AsistenciaAdminEstadisticas } from '@data/models';
import { AttendancesAdminService } from '@features/intranet/pages/admin/attendances/services';
import { HubWidgetsFacade } from './hub-widgets.facade';
import { SkeletonLoaderComponent } from '@shared/components';

import { BlockIllustrationComponent, ChartBarsComponent, ChartDonutComponent } from './charts';

import {
	buildAsistenciaAttention,
	buildAsistenciaDonut,
	buildAsistenciaPending,
	buildAsistenciaKpis,
	countPendingJustifications,
} from './asistencia-hub-widget.logic';

const CAPABILITY_STATS = 'ASISTENCIA_ADMIN_PAGE_VIEW';
const CAPABILITY_JUSTIFICATIONS = 'JUSTIFICACION_ASISTENCIA_API_APPROVE';

/**
 * Widget del hub «Asistencia»: KPIs del día y bloque «Requiere atención». Una carga al entrar,
 * sin polling. Cada fuente falla en silencio (su KPI se omite) y solo se consulta con capability.
 */
@Component({
	selector: 'app-asistencia-hub-widget',
	standalone: true,
	imports: [RouterLink, SkeletonLoaderComponent, BlockIllustrationComponent, ChartBarsComponent, ChartDonutComponent],
	templateUrl: './asistencia-hub-widget.component.html',
	styleUrl: './asistencia-hub-widget.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AsistenciaHubWidgetComponent implements OnInit {
	private readonly permissions = inject(UserPermissionsService);
	private readonly attendanceApi = inject(AttendancesAdminService);
	private readonly hubData = inject(HubWidgetsFacade);
	private readonly destroyRef = inject(DestroyRef);

	private readonly canSeeStats = this.permissions.hasCapability(CAPABILITY_STATS);
	private readonly canSeeJustifications = this.permissions.hasCapability(CAPABILITY_JUSTIFICATIONS);

	private readonly stats = signal<AsistenciaAdminEstadisticas | null>(null);
	private readonly pending = signal<number | null>(null);

	protected readonly loading = signal(false);
	protected readonly enabled = this.canSeeStats || this.canSeeJustifications;
	protected readonly kpis = computed(() => buildAsistenciaKpis(this.stats(), this.pending()));
	protected readonly attention = computed(() => buildAsistenciaAttention(this.stats(), this.pending()));
	protected readonly donut = computed(() => buildAsistenciaDonut(this.stats()));
	protected readonly pendingBars = computed(() => buildAsistenciaPending(this.pending()));
	protected readonly skeletonCount = Array.from(
		{ length: (this.canSeeStats ? 3 : 0) + (this.canSeeJustifications ? 1 : 0) },
		(_, i) => i,
	);

	ngOnInit(): void {
		this.load();
	}

	protected load(): void {
		if (!this.enabled) return;
		this.loading.set(true);

		forkJoin({
			stats: this.canSeeStats
				? this.attendanceApi.obtenerEstadisticas(formatDateLocalIso(new Date())).pipe(catchError(() => of(null)))
				: of(null),
			pending: this.canSeeJustifications
				? this.hubData.getPendingJustifications().pipe(catchError(() => of(null)))
				: of(null),
		})
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe(({ stats, pending }) => {
				this.stats.set(stats);
				this.pending.set(pending === null ? null : countPendingJustifications(pending));
				this.loading.set(false);
			});
	}
}
