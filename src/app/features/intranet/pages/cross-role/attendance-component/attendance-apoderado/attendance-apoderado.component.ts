// #region Imports
import { ErrorHandlerService, StorageService } from '@core/services';
import { HijoApoderado } from '@data/models';
import { AttendanceService } from '@intranet-shared/services';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';

import { AttendanceDataService } from '@features/intranet/services/attendance/attendance-data.service';
import { AttendanceLegendComponent } from '@app/features/intranet/components/attendance/attendance-legend/attendance-legend.component';
import { AttendanceScopeStudentNoticeComponent } from '@intranet-shared/components/attendance-scope-student-notice';
import { AttendanceTable } from '../models/attendance.types';
import { AttendanceHeatmapComponent } from '@features/intranet/components/attendance/attendance-heatmap/attendance-heatmap.component';
import { EmptyStateComponent } from '@features/intranet/components/attendance/empty-state/empty-state.component';
import { UMBRAL_GRADO_ASISTENCIA_DIARIA } from '@shared/constants';
import { finalize, type Subscription } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

/**
 * Componente Container para vista de asistencias de Apoderados.
 * Maneja la selección de hijos y muestra sus ingresos/salidas.
 */
// #endregion
// #region Implementation
@Component({
	selector: 'app-attendance-apoderado',
	standalone: true,
	imports: [
		AttendanceHeatmapComponent,
		EmptyStateComponent,
		AttendanceLegendComponent,
		AttendanceScopeStudentNoticeComponent,
	],
	templateUrl: './attendance-apoderado.component.html',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AttendanceApoderadoComponent implements OnInit {
	private asistenciaService = inject(AttendanceService);
	private storage = inject(StorageService);
	private attendanceDataService = inject(AttendanceDataService);
	private destroyRef = inject(DestroyRef);
	private errorHandler = inject(ErrorHandlerService);

	// Una carga nueva cancela la anterior de su tipo: la respuesta lenta de otro hijo/mes
	// no debe pintar su asistencia bajo el nombre del hijo actualmente seleccionado.
	private asistenciasSub: Subscription | null = null;
	private ingresosSub: Subscription | null = null;
	private salidasSub: Subscription | null = null;

	// * Local state for child list + selection.
	readonly loading = signal(false);
	readonly hijos = signal<HijoApoderado[]>([]);
	readonly selectedHijoId = signal<number | null>(null);
	readonly selectedHijo = computed(() => {
		const id = this.selectedHijoId();
		return this.hijos().find((h) => h.estudianteId === id) || null;
	});

	/**
	 * Plan 27 · INV-C11: `true` si el hijo seleccionado tiene `GRA_Orden < 5`.
	 * Reemplaza las tablas por el aviso "aún no usa asistencia biométrica".
	 */
	readonly selectedHijoFueraDeAlcance = computed(() => {
		const orden = this.selectedHijo()?.graOrden;
		return typeof orden === 'number' && orden < UMBRAL_GRADO_ASISTENCIA_DIARIA;
	});

	// * Attendance tables update from the selected child and month.
	readonly ingresos = signal<AttendanceTable>(
		this.attendanceDataService.createEmptyTable('Ingresos'),
	);
	readonly salidas = signal<AttendanceTable>(
		this.attendanceDataService.createEmptyTable('Salidas'),
	);

	ngOnInit(): void {
		// * Initial load fetches children and restores last selection.
		this.loadHijos();
	}

	private loadHijos(): void {
		this.loading.set(true);

		this.asistenciaService
			.getHijos()
			.pipe(
				takeUntilDestroyed(this.destroyRef),
				finalize(() => {
					if (this.hijos().length === 0) {
						this.loading.set(false);
					}
				}),
			)
			.subscribe({
				next: (hijos) => {
					this.hijos.set(hijos);
					if (hijos.length > 0) {
						this.restoreSelectedHijo();
						this.loadHijoAsistencias();
					}
				},
				error: () => {
					this.loading.set(false);
				},
			});
	}

	selectHijo(estudianteId: number): void {
		if (this.selectedHijoId() === estudianteId) return;

		this.selectedHijoId.set(estudianteId);
		this.saveSelectedHijo();
		this.loadHijoAsistencias();
	}

	private restoreSelectedHijo(): void {
		// * Try persisted selection, otherwise default to first child.
		const hijoId = this.storage.getSelectedHijoId();
		if (hijoId !== null && this.hijos().some((h) => h.estudianteId === hijoId)) {
			this.selectedHijoId.set(hijoId);
			return;
		}
		const firstHijo = this.hijos()[0];
		if (firstHijo) {
			this.selectedHijoId.set(firstHijo.estudianteId);
		}
	}

	private saveSelectedHijo(): void {
		const id = this.selectedHijoId();
		if (id) {
			this.storage.setSelectedHijoId(id);
		}
	}

	private loadHijoAsistencias(): void {
		const hijoId = this.selectedHijoId();
		const hijo = this.selectedHijo();
		if (!hijoId || !hijo) {
			this.loading.set(false);
			return;
		}

		// * Fetch month summary for the selected child and map to tables.
		this.asistenciasSub?.unsubscribe();
		this.ingresosSub?.unsubscribe();
		this.salidasSub?.unsubscribe();
		this.loading.set(true);
		const { selectedMonth, selectedYear } = this.ingresos();

		this.asistenciasSub = this.asistenciaService
			.getAsistenciaHijo(hijoId, selectedMonth, selectedYear)
			.pipe(
				takeUntilDestroyed(this.destroyRef),
				finalize(() => this.loading.set(false)),
			)
			.subscribe({
				next: (response) => {
					if (response) {
						const tables = this.attendanceDataService.processAsistencias(
							response.detalle,
							selectedMonth,
							selectedYear,
							hijo.nombreCompleto,
							response.conteoEstados,
							response.feriados,
						);
						this.ingresos.set(tables.ingresos);
						this.salidas.set(tables.salidas);
					} else {
						this.ingresos.set(this.attendanceDataService.createEmptyTable('Ingresos'));
						this.salidas.set(this.attendanceDataService.createEmptyTable('Salidas'));
					}
				},
				error: () => this.onLoadError(),
			});
	}

	onIngresosMonthChange(month: number): void {
		// * Month selector updates only the ingresos table.
		this.ingresos.update((table) => ({ ...table, selectedMonth: month }));
		this.reloadHijoIngresos();
	}

	onSalidasMonthChange(month: number): void {
		// * Month selector updates only the salidas table.
		this.salidas.update((table) => ({ ...table, selectedMonth: month }));
		this.reloadHijoSalidas();
	}

	private reloadHijoIngresos(): void {
		const hijoId = this.selectedHijoId();
		const hijo = this.selectedHijo();
		if (!hijoId || !hijo) return;

		const { selectedMonth, selectedYear } = this.ingresos();

		this.ingresosSub?.unsubscribe();
		this.ingresosSub = this.asistenciaService
			.getAsistenciaHijo(hijoId, selectedMonth, selectedYear)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (response) => {
					if (response) {
						const tables = this.attendanceDataService.processAsistencias(
							response.detalle,
							selectedMonth,
							selectedYear,
							hijo.nombreCompleto,
							response.conteoEstados,
							response.feriados,
						);
						this.ingresos.set(tables.ingresos);
					}
				},
				error: () => this.onLoadError(),
			});
	}

	private reloadHijoSalidas(): void {
		const hijoId = this.selectedHijoId();
		const hijo = this.selectedHijo();
		if (!hijoId || !hijo) return;

		const { selectedMonth, selectedYear } = this.salidas();

		this.salidasSub?.unsubscribe();
		this.salidasSub = this.asistenciaService
			.getAsistenciaHijo(hijoId, selectedMonth, selectedYear)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (response) => {
					if (response) {
						const tables = this.attendanceDataService.processAsistencias(
							response.detalle,
							selectedMonth,
							selectedYear,
							hijo.nombreCompleto,
							response.conteoEstados,
							response.feriados,
						);
						this.salidas.set(tables.salidas);
					}
				},
				error: () => this.onLoadError(),
			});
	}

	/** Avisa del fallo y no deja la asistencia vieja (de otro hijo o mes) a la vista. */
	private onLoadError(): void {
		this.ingresos.update((t) => ({ ...this.attendanceDataService.createEmptyTable('Ingresos'), selectedMonth: t.selectedMonth, selectedYear: t.selectedYear }));
		this.salidas.update((t) => ({ ...this.attendanceDataService.createEmptyTable('Salidas'), selectedMonth: t.selectedMonth, selectedYear: t.selectedYear }));
		this.errorHandler.showError('Error', 'No se pudo cargar la asistencia. Inténtalo nuevamente.');
	}

	reload(): void {
		this.loadHijoAsistencias();
	}
}
// #endregion
