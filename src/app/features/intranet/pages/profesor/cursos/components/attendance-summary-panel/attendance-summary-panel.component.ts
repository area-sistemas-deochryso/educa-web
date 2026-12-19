import { Component, ChangeDetectionStrategy, input, output, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { AsistenciaCursoResumenDto } from '@features/intranet/pages/profesor/models';
import { ErrorStateComponent, RecordCardComponent, RecordCardListComponent, injectIsMobile } from '@shared/components';
import type { RecordCardField } from '@shared/components';
import { SkeletonColumnDef, TableSkeletonComponent } from '@intranet-shared/components';
import { EduButton, EduDatePicker, EduTable, EduTag } from '@edu-ui';
import { formatPorcentaje, sumarConteos } from './attendance-summary-panel.helpers';

interface MetricCard {
	label: string;
	value: string;
	tone: 'brand' | 'success' | 'warn' | 'danger' | 'neutral';
}

@Component({
	selector: 'app-attendance-summary-panel',
	standalone: true,
	imports: [
		FormsModule,
		EduButton,
		EduDatePicker,
		EduTable,
		EduTag,
		ErrorStateComponent,
		RecordCardComponent,
		RecordCardListComponent,
		TableSkeletonComponent,
	],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './attendance-summary-panel.component.html',
	styleUrl: './attendance-summary-panel.component.scss',
})
export class AttendanceSummaryPanelComponent {
	// #region Inputs
	readonly resumen = input<AsistenciaCursoResumenDto | null>(null);
	readonly loading = input(false);
	readonly error = input<string | null>(null);
	// #endregion

	// #region Outputs
	readonly buscar = output<{ fechaInicio: string; fechaFin: string }>();
	// #endregion

	// #region Estado local
	fechaInicio: Date = this.getFirstDayOfMonth();
	fechaFin: Date = new Date();
	/** Rango de la última búsqueda: el aviso «sin clases» nombra las fechas consultadas, no las del picker. */
	private readonly rangoBuscado = signal<{ inicio: string; fin: string } | null>(null);
	protected readonly isMobile = injectIsMobile();
	protected readonly formatPorcentaje = formatPorcentaje;
	// #endregion

	// #region Skeleton config
	readonly tableColumns: SkeletonColumnDef[] = [
		{ width: '50px', cellType: 'text' },
		{ width: 'flex', cellType: 'text' },
		{ width: '100px', cellType: 'text' },
		{ width: '60px', cellType: 'badge' },
		{ width: '60px', cellType: 'badge' },
		{ width: '60px', cellType: 'badge' },
		{ width: '60px', cellType: 'badge' },
		{ width: '70px', cellType: 'text' },
		{ width: '110px', cellType: 'badge' }];
	// #endregion

	// #region Computed
	readonly hasData = computed(() => {
		const r = this.resumen();
		return r !== null && r.estudiantes.length > 0;
	});

	/** Tarjetas de totales: conteos sumados del resumen; el % global es cifra del servidor (`INV-AC11`), sin recalcular. */
	readonly metricas = computed<MetricCard[] | null>(() => {
		const r = this.resumen();
		if (!r || r.estudiantes.length === 0) return null;
		const stats = sumarConteos(r);
		const global = formatPorcentaje(r.porcentajeAsistenciaGlobal);
		return [
			{ label: 'Clases', value: String(stats.totalClases), tone: 'brand' },
			{ label: 'Presentes', value: String(stats.presentes), tone: 'success' },
			{ label: 'Tardes', value: String(stats.tardes), tone: 'warn' },
			{ label: 'Faltas', value: String(stats.faltas), tone: 'danger' },
			{ label: 'Justificadas', value: String(stats.justificadas), tone: 'neutral' },
			{ label: 'Asistencia', value: global.text, tone: global.severity === 'secondary' ? 'neutral' : global.severity },
		];
	});

	/** El rango no tiene clases registradas: no hay base para ningún porcentaje (`INV-C19`). */
	readonly sinClases = computed(() => this.resumen()?.totalClases === 0 && this.hasData());

	readonly sinClasesMensaje = computed(() => {
		const rango = this.rangoBuscado();
		return rango
			? `No hay clases registradas del ${this.displayDate(rango.inicio)} al ${this.displayDate(rango.fin)}.`
			: 'No hay clases registradas en el rango elegido.';
	});
	// #endregion

	// #region Handlers
	onBuscar(): void {
		const inicio = this.formatDate(this.fechaInicio);
		const fin = this.formatDate(this.fechaFin);
		this.rangoBuscado.set({ inicio, fin });
		this.buscar.emit({ fechaInicio: inicio, fechaFin: fin });
	}
	// #endregion

	// #region Helpers
	/** Datos de la tarjeta móvil de un estudiante (mismas columnas que la tabla). */
	cardFields(est: AsistenciaCursoResumenDto['estudiantes'][number]): RecordCardField[] {
		return [
			{ label: 'DNI', value: est.dni },
			{ label: 'Presente', value: String(est.totalPresente) },
			{ label: 'Tarde', value: String(est.totalTarde) },
			{ label: 'Falta', value: String(est.totalFalto) },
			{ label: 'Justificadas', value: String(est.totalJustificadas ?? 0) },
			{ label: 'Clases', value: String(est.totalClases) },
		];
	}

	private displayDate(iso: string): string {
		const [y, m, d] = iso.split('-');
		return `${d}/${m}/${y}`;
	}

	private formatDate(date: Date): string {
		const y = date.getFullYear();
		const m = String(date.getMonth() + 1).padStart(2, '0');
		const d = String(date.getDate()).padStart(2, '0');
		return `${y}-${m}-${d}`;
	}

	private getFirstDayOfMonth(): Date {
		const now = new Date();
		return new Date(now.getFullYear(), now.getMonth(), 1);
	}
	// #endregion
}
