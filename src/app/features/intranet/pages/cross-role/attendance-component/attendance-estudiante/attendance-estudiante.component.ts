// #region Imports
import { AttendanceSignalRService } from '@core/services';
import { ViewAsContextService } from '@core/services/view-as';
import { AttendanceService } from '@intranet-shared/services';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { logger } from '@core/helpers';

import { AttendanceDataService } from '@features/intranet/services/attendance/attendance-data.service';
import { AttendanceLegendComponent } from '@app/features/intranet/components/attendance/attendance-legend/attendance-legend.component';
import { AttendanceMiniDashboardComponent } from './components/attendance-mini-dashboard/attendance-mini-dashboard.component';
import { AttendanceScopeStudentNoticeComponent } from '@intranet-shared/components/attendance-scope-student-notice';
import { AttendanceTable, CombinedAttendanceTable } from '../models/attendance.types';
import { AttendanceCombinedHeatmapComponent } from '@features/intranet/components/attendance/attendance-combined-heatmap/attendance-combined-heatmap.component';
import { AttendanceHeatmapComponent } from '@features/intranet/components/attendance/attendance-heatmap/attendance-heatmap.component';
import { AuthStore } from '@core/store';
import { EduSelectButton } from '@edu-ui';
import { EmptyStateComponent } from '@features/intranet/components/attendance/empty-state/empty-state.component';
import { UMBRAL_GRADO_ASISTENCIA_DIARIA } from '@shared/constants';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

/** `unified` = entry and exit in the same cell; `split` = one calendar each. */
export type AttendanceViewMode = 'unified' | 'split';

interface ViewModeOption {
	label: string;
	value: AttendanceViewMode;
}

// #endregion
// #region Implementation
@Component({
	selector: 'app-attendance-estudiante',
	standalone: true,
	imports: [
		FormsModule,
		EduSelectButton,
		AttendanceHeatmapComponent,
		AttendanceCombinedHeatmapComponent,
		AttendanceMiniDashboardComponent,
		EmptyStateComponent,
		AttendanceLegendComponent,
		AttendanceScopeStudentNoticeComponent,
	],
	templateUrl: './attendance-estudiante.component.html',
	styles: `
		.view-mode-selector {
			display: flex;
			justify-content: flex-end;
			margin-bottom: 0.75rem;
		}
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AttendanceEstudianteComponent implements OnInit {
	private asistenciaService = inject(AttendanceService);
	private attendanceDataService = inject(AttendanceDataService);
	private authStore = inject(AuthStore);
	private destroyRef = inject(DestroyRef);
	private asistenciaSignalR = inject(AttendanceSignalRService);
	private viewAsContext = inject(ViewAsContextService);

	// * INV-VIEWAS01 (identity labels): the impersonated student's name under "ver como",
	//   then the session user's; the fallback keeps the UI stable if the profile is missing.
	private readonly userName = computed(
		() =>
			this.viewAsContext.activeContext()?.nombreCompleto ??
			this.authStore.user()?.nombreCompleto ??
			'Estudiante',
	);

	// * Student view uses personalized table titles.
	readonly ingresos = signal<AttendanceTable>(
		this.attendanceDataService.createEmptyTable('Mis Ingresos'),
	);
	readonly salidas = signal<AttendanceTable>(
		this.attendanceDataService.createEmptyTable('Mis Salidas'),
	);
	readonly loading = signal(false);
	readonly hasData = signal(false);

	// * Not persisted: the page always opens in the unified view.
	readonly viewMode = signal<AttendanceViewMode>('unified');
	readonly viewModeOptions: ViewModeOption[] = [
		{ label: 'Unificado', value: 'unified' },
		{ label: 'Separado', value: 'split' },
	];

	/** `null` while ingresos and salidas belong to different months (only possible after the split view). */
	readonly combined = computed<CombinedAttendanceTable | null>(() =>
		this.attendanceDataService.combineTables(this.ingresos(), this.salidas(), 'Mis Asistencias'),
	);

	// * Plan 27 · INV-C11: GRA_Orden del salón activo (lo trae el BE en ResumenAsistenciaDto).
	// null mientras no cargó; undefined si el BE no lo envió o no tiene salón activo.
	readonly graOrden = signal<number | null | undefined>(null);

	/** `true` si el estudiante NO está dentro del alcance biométrico (< umbral). */
	readonly fueraDeAlcance = computed(() => {
		const orden = this.graOrden();
		return typeof orden === 'number' && orden < UMBRAL_GRADO_ASISTENCIA_DIARIA;
	});

	ngOnInit(): void {
		// * Initial load uses the current month.
		this.loadAsistencias();
		this.setupSignalR();
	}

	private setupSignalR(): void {
		this.asistenciaSignalR.connect().catch((err) => {
			logger.warn('AttendanceEstudiante: No se pudo conectar a AsistenciaHub', err);
		});

		// * Reload current month data when a new attendance is registered today.
		this.asistenciaSignalR.asistenciaRegistrada$
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe(() => {
				const now = new Date();
				const currentMonth = now.getMonth() + 1;
				const currentYear = now.getFullYear();
				const ingresosIsCurrentMonth =
					this.ingresos().selectedMonth === currentMonth &&
					this.ingresos().selectedYear === currentYear;
				const salidasIsCurrentMonth =
					this.salidas().selectedMonth === currentMonth &&
					this.salidas().selectedYear === currentYear;

				if (ingresosIsCurrentMonth || salidasIsCurrentMonth) {
					logger.log('AttendanceEstudiante: Asistencia registrada vía SignalR → recargando');
					this.loadAsistencias();
				}
			});
	}

	private loadAsistencias(): void {
		// * Default to current month/year on first render.
		const now = new Date();
		this.loadMonth(now.getMonth() + 1, now.getFullYear());
	}

	/** Single fetch that sets ingresos and salidas for the same month. */
	private loadMonth(month: number, year: number): void {
		this.loading.set(true);

		this.asistenciaService
			.getMisAsistencias(month, year)
			.pipe(
				finalize(() => this.loading.set(false)),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe((resumen) => {
				// Plan 27 · INV-C11: el BE publica graOrden en el resumen.
				this.graOrden.set(resumen?.graOrden ?? null);
				if (resumen && resumen.detalle && resumen.detalle.length > 0) {
					this.hasData.set(true);
					// * Map raw asistencia rows into table-friendly structures.
					const { ingresos, salidas } = this.attendanceDataService.processAsistencias(
						resumen.detalle,
						month,
						year,
						this.userName(),
						resumen.conteoEstados,
						resumen.feriados,
					);
					this.ingresos.set(ingresos);
					this.salidas.set(salidas);
				} else {
					this.hasData.set(false);
					// * Reset tables when no data is returned.
					this.ingresos.set(this.attendanceDataService.createEmptyTable('Mis Ingresos'));
					this.salidas.set(this.attendanceDataService.createEmptyTable('Mis Salidas'));
				}
			});
	}

	/** Unified view: one month selector reloads ingresos and salidas together. */
	onMonthChange(month: number): void {
		this.loadMonth(month, this.ingresos().selectedYear);
	}

	setViewMode(mode: AttendanceViewMode): void {
		this.viewMode.set(mode);
		// * The split view can leave each table on a different month; realign them on the entry month.
		if (mode === 'unified' && this.combined() === null) {
			this.onMonthChange(this.ingresos().selectedMonth);
		}
	}

	onIngresosMonthChange(month: number): void {
		const currentYear = this.ingresos().selectedYear;

		// * Fetch only the requested month; keep salidas unless same month.
		this.loading.set(true);

		this.asistenciaService
			.getMisAsistencias(month, currentYear)
			.pipe(
				finalize(() => this.loading.set(false)),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe((resumen) => {
				this.graOrden.set(resumen?.graOrden ?? null);
				if (resumen && resumen.detalle && resumen.detalle.length > 0) {
					this.hasData.set(true);
					const { ingresos, salidas } = this.attendanceDataService.processAsistencias(
						resumen.detalle,
						month,
						currentYear,
						this.userName(),
						resumen.conteoEstados,
						resumen.feriados,
					);
					this.ingresos.set(ingresos);
					// Salidas mantienen su mes actual
					const currentSalidasMonth = this.salidas().selectedMonth;
					if (currentSalidasMonth === month) {
						this.salidas.set(salidas);
					}
				} else {
					this.hasData.set(false);
					// * Clear only ingresos table on empty response.
					this.ingresos.set(this.attendanceDataService.createEmptyTable('Mis Ingresos'));
				}
			});
	}

	onSalidasMonthChange(month: number): void {
		const currentYear = this.salidas().selectedYear;

		// * Fetch only the requested month; keep ingresos unless same month.
		this.loading.set(true);

		this.asistenciaService
			.getMisAsistencias(month, currentYear)
			.pipe(
				finalize(() => this.loading.set(false)),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe((resumen) => {
				this.graOrden.set(resumen?.graOrden ?? null);
				if (resumen && resumen.detalle && resumen.detalle.length > 0) {
					this.hasData.set(true);
					const { ingresos, salidas } = this.attendanceDataService.processAsistencias(
						resumen.detalle,
						month,
						currentYear,
						this.userName(),
						resumen.conteoEstados,
						resumen.feriados,
					);
					this.salidas.set(salidas);
					// Ingresos mantienen su mes actual
					const currentIngresosMonth = this.ingresos().selectedMonth;
					if (currentIngresosMonth === month) {
						this.ingresos.set(ingresos);
					}
				} else {
					this.hasData.set(false);
					// * Clear only salidas table on empty response.
					this.salidas.set(this.attendanceDataService.createEmptyTable('Mis Salidas'));
				}
			});
	}

	reload(): void {
		this.loadAsistencias();
	}
}
// #endregion
