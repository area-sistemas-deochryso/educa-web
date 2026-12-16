import { StorageService } from '@core/services';
import { AttendanceStatus, GradoSeccion, computeStatsFromTableCounts } from '@data/models';
import { AttendanceService } from '@intranet-shared/services';
import { logger } from '@core/helpers';
import { periodoEnMes, filtrarPorPeriodoAcademico } from '@shared/models';
import { guardedFilter } from '@app/shared/utils';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, ViewChild, computed, effect, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { AttendanceLegendStatsComponent } from '@features/intranet/components/attendance/attendance-legend-stats/attendance-legend-stats.component';
import { AttendanceScopeBannerComponent } from '@intranet-shared/components/attendance-scope-banner';
import { esGradoAsistenciaDiaria } from '@shared/constants';
import { AttendanceHeatmapComponent, HeatmapCellClick } from '@features/intranet/components/attendance/attendance-heatmap/attendance-heatmap.component';
import { AttendanceTemporalNavComponent } from '@features/intranet/components/attendance/attendance-temporal-nav/attendance-temporal-nav.component';
import { JustificationDialogComponent, JustificationResult } from '@features/intranet/components/attendance/justification-dialog/justification-dialog.component';
import { AttendanceTableSkeletonComponent } from '@features/intranet/components/attendance/attendance-table-skeleton/attendance-table-skeleton.component';
import { AttendanceDateContext } from '../../attendance-date-context';
import { AttendanceViewController } from '@features/intranet/services/attendance/attendance-view.service';
import { SelectorContext } from '@features/intranet/services/attendance/attendance-view.models';
import { AttendancePdfService } from '@features/intranet/services/attendance/attendance-pdf.service';
import { AttendanceStatsService } from '@features/intranet/services/attendance/attendance-stats.service';
import { VIEW_MODE } from '@features/intranet/components/attendance/attendance-header/attendance-header.component';
import { EmptyStateComponent } from '@features/intranet/components/attendance/empty-state/empty-state.component';
import { FormsModule } from '@angular/forms';
import { GradoSeccionSelectorComponent } from '@features/intranet/components/attendance/grado-seccion-selector/grado-seccion-selector.component';
import { finalize } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EduButton, EduInputText } from '@edu-ui';

/** Vista por mes de los estudiantes del director: un estudiante, mapa de calor de ingresos y salidas. */
@Component({
	selector: 'app-students-month',
	standalone: true,
	imports: [AttendanceHeatmapComponent, AttendanceTemporalNavComponent, AttendanceTableSkeletonComponent, GradoSeccionSelectorComponent, EmptyStateComponent, AttendanceLegendStatsComponent, AttendanceScopeBannerComponent, JustificationDialogComponent, EduButton, EduInputText, FormsModule],
	providers: [AttendanceViewController, AttendancePdfService, AttendanceStatsService],
	templateUrl: './students-month.component.html',
	styleUrl: './students-month.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StudentsMonthComponent implements OnInit {
	@ViewChild(JustificationDialogComponent) justificationDialog!: JustificationDialogComponent;

	private asistenciaService = inject(AttendanceService);
	private storage = inject(StorageService);
	private destroyRef = inject(DestroyRef);
	private router = inject(Router);
	readonly view = inject(AttendanceViewController);
	private readonly dateContext = inject(AttendanceDateContext);

	constructor() {
		// * El mes arranca desde el contexto compartido para no reiniciarse al cambiar de pestaña.
		this.view.viewMode.set(VIEW_MODE.Mes);
		this.view.ingresos.update((t) => this.dateContext.withSharedMonth(t));
		this.view.salidas.update((t) => this.dateContext.withSharedMonth(t));
	}

	private readonly shareMonthWithTabs = effect(() => {
		this.dateContext.shareMonthOf(this.view.ingresos());
	});

	// #region Tipo de reporte
	readonly activeStatus = signal<AttendanceStatus | null>(null);
	readonly legendStats = computed(() => {
		const est = this.view.selectedEstudiante();
		// La leyenda sale de la tabla de Ingresos: incluye los días hábiles sin registro como F (INV-C15).
		return est ? computeStatsFromTableCounts(this.view.ingresos().counts) : this.view.estadisticasDia();
	});
	readonly hasMonthData = computed(() => {
		const ing = this.view.ingresos().counts;
		const sal = this.view.salidas().counts;
		return (ing.A + ing.T + ing.F + ing.J) > 0 || (sal.A + sal.T + sal.F + sal.J) > 0;
	});

	readonly currentMonthDate = computed(() => {
		const t = this.view.ingresos();
		return new Date(t.selectedYear, t.selectedMonth - 1, 1);
	});

	readonly savingJustificacion = signal(false);

	// #region Month search (unified filter bar)
	readonly monthSearchTerm = signal('');
	readonly monthShowSuggestions = signal(false);

	readonly monthFilteredStudents = computed(() => {
		const term = this.monthSearchTerm().toLowerCase().trim();
		const hijos = this.view.estudiantesAsHijos();
		if (!term) return hijos;
		return hijos.filter(h =>
			h.nombreCompleto.toLowerCase().includes(term) ||
			(h.dni && h.dni.toLowerCase().includes(term)),
		);
	});

	private readonly syncSearchWithSelection = effect(() => {
		const est = this.view.selectedEstudiante();
		if (est && !this.monthShowSuggestions()) {
			this.monthSearchTerm.set(est.nombreCompleto);
		}
	});

	onMonthSearchFocus(): void {
		this.monthSearchTerm.set('');
		this.monthShowSuggestions.set(true);
	}

	onMonthSearchBlur(): void {
		setTimeout(() => {
			this.monthShowSuggestions.set(false);
			const est = this.view.selectedEstudiante();
			if (est) this.monthSearchTerm.set(est.nombreCompleto);
		}, 200);
	}

	selectStudentFromSearch(estudianteId: number): void {
		this.view.selectEstudiante(estudianteId);
		this.monthShowSuggestions.set(false);
	}

	onPreviousMonth(): void {
		const t = this.view.ingresos();
		this.view.onMonthChange(t.selectedMonth === 1 ? 12 : t.selectedMonth - 1);
	}

	onNextMonth(): void {
		const t = this.view.ingresos();
		this.view.onMonthChange(t.selectedMonth === 12 ? 1 : t.selectedMonth + 1);
	}
	// #endregion

	// #endregion
	// #region Grados y secciones
	private readonly allGradosSecciones = signal<GradoSeccion[]>([]);
	readonly gradosSecciones = computed(() => {
		const all = guardedFilter(
			this.allGradosSecciones(),
			(gs) => esGradoAsistenciaDiaria(gs.graOrden),
			'gradosSecciones.esGradoAsistenciaDiaria',
		);
		const month = this.view.ingresos().selectedMonth;
		const periodo = periodoEnMes(month);
		return filtrarPorPeriodoAcademico(all, periodo, (gs) => gs.seccion);
	});
	readonly selectedGradoSeccion = signal<GradoSeccion | null>(null);

	// Cowork F-004 · INV-C11 — `true` cuando el grado seleccionado queda fuera del
	// alcance del biométrico CrossChex (`GRA_Orden < UMBRAL_GRADO_ASISTENCIA_DIARIA`).
	readonly gradoFueraAlcance = computed(() => {
		const gs = this.selectedGradoSeccion();
		if (!gs) return false;
		return !esGradoAsistenciaDiaria(gs.graOrden);
	});

	ngOnInit(): void {
		this.view.init({
			loadEstudiantes: (grado, seccion, mes, anio) =>
				this.asistenciaService.getAsistenciasGradoDirector(grado, seccion, mes, anio),
			loadDia: (grado, seccion, fecha) =>
				this.asistenciaService.getAsistenciaDiaDirector(grado, seccion, fecha),
			getSelectorContext: () => this.getSelectorContext(),
			onMonthChange: () => this.reselectGradoSeccionIfNeeded(),
			getStoredEstudianteId: () => this.storage.getSelectedEstudianteDirectorId(),
			setStoredEstudianteId: (id) => this.storage.setSelectedEstudianteDirectorId(id),
		});
		this.loadGradosSecciones();
	}

	// #endregion
	// #region Carga y selección de grado/sección
	private loadGradosSecciones(): void {
		this.view.loading.set(true);

		this.asistenciaService
			.getGradosSeccionesDisponibles()
			.pipe(
				takeUntilDestroyed(this.destroyRef),
				finalize(() => {
					if (this.gradosSecciones().length === 0) {
						this.view.loading.set(false);
					}
				}),
			)
			.subscribe({
				next: (grados) => {
					this.allGradosSecciones.set(grados);
					if (this.gradosSecciones().length > 0) {
						this.restoreSelectedGradoSeccion();
						this.view.reload();
					}
				},
				error: () => {
					this.view.loading.set(false);
				},
			});
	}

	selectGradoSeccion(gradoSeccion: GradoSeccion): void {
		const current = this.selectedGradoSeccion();
		if (current?.grado === gradoSeccion.grado && current?.seccion === gradoSeccion.seccion)
			return;

		this.selectedGradoSeccion.set(gradoSeccion);
		this.saveSelectedGradoSeccion();
		this.view.reload();
	}

	private restoreSelectedGradoSeccion(): void {
		const saved = this.storage.getSelectedGradoSeccionDirector();
		if (saved) {
			const found = this.gradosSecciones().find(
				(gs) => gs.grado === saved.grado && gs.seccion === saved.seccion,
			);
			if (found) {
				this.selectedGradoSeccion.set(found);
				return;
			}
		}
		const first = this.gradosSecciones()[0];
		if (first) {
			this.selectedGradoSeccion.set(first);
		}
	}

	private saveSelectedGradoSeccion(): void {
		const gs = this.selectedGradoSeccion();
		if (gs) {
			this.storage.setSelectedGradoSeccionDirector(gs);
		}
	}

	private reselectGradoSeccionIfNeeded(): void {
		const current = this.selectedGradoSeccion();
		const filtered = this.gradosSecciones();
		if (
			current &&
			filtered.some((gs) => gs.grado === current.grado && gs.seccion === current.seccion)
		) {
			return;
		}
		const first = filtered[0] ?? null;
		this.selectedGradoSeccion.set(first);
		if (first) {
			this.saveSelectedGradoSeccion();
		}
	}

	// #endregion
	// #region Delegados (llamados por la vista contenedora)
	reload(): void {
		this.view.reload();
	}

	// #endregion
	navigateToReportes(): void {
		this.router.navigate(['/intranet/admin/asistencias/reportes']);
	}

	onEditarEnAdminMes(): void {
		const estudiante = this.view.selectedEstudiante();
		if (!estudiante) return;
		this.router.navigate(['/intranet/admin/asistencias/gestion'], {
			queryParams: {
				tipoPersona: 'E',
				dni: estudiante.dni,
			},
		});
	}

	onHeatmapCellClick(event: HeatmapCellClick): void {
		const estudiante = this.view.selectedEstudiante();
		if (!estudiante) return;
		this.justificationDialog.open({
			personId: estudiante.estudianteId,
			personName: estudiante.nombreCompleto,
			personDni: estudiante.dni,
			date: event.date,
			isJustified: event.status === 'J',
		});
	}

	onJustifyFromHeatmap(result: JustificationResult): void {
		this.savingJustificacion.set(true);
		this.asistenciaService
			.justificarAsistencia(result.personId, result.date, result.observacion, result.quitar)
			.pipe(
				takeUntilDestroyed(this.destroyRef),
				finalize(() => this.savingJustificacion.set(false)),
			)
			.subscribe({
				// * El interceptor desenvuelve la respuesta: llegar aquí ya es éxito. Los errores muestran su toast.
				next: () => {
					this.dateContext.markDataChanged();
					this.view.reload();
				},
				error: (err) => logger.warn('AsistenciaDirector: no se pudo justificar', err),
			});
	}

	// #endregion

	private getSelectorContext(): SelectorContext | null {
		const gs = this.selectedGradoSeccion();
		if (!gs) return null;
		return { grado: gs.grado, gradoCodigo: gs.gradoCodigo, seccion: gs.seccion };
	}
}
