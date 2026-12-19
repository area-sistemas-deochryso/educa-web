// #region Imports
import { AttendanceSignalRService } from '@core/services';
import { AttendanceService } from '@intranet-shared/services';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { logger } from '@core/helpers';

import {
	AttendanceDataService,
	FECHA_INICIO_REGISTRO,
} from '@features/intranet/services/attendance/attendance-data.service';
import { PageHeaderComponent } from '@features/intranet/shared/components/page-header/page-header.component';
import { AttendanceStudentSummaryComponent } from './components/attendance-student-summary/attendance-student-summary.component';
import { EduMonthCalendar, EduPeriodNav, EduStateBlock, EduStatusChip } from '@edu-ui';
import type { EduCalendarDay } from '@edu-ui';
import { UMBRAL_GRADO_ASISTENCIA_DIARIA } from '@shared/constants';
import { buildStudentMonth, studentDayKey } from './student-month.mapper';
import type { StudentDayDetail } from './student-month.mapper';
import type { ResumenAsistencia } from '@data/models';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

type LoadState = 'loading' | 'ready' | 'error';

const MONTH_NAME = new Intl.DateTimeFormat('es-PE', { month: 'long' });
const MONTH_LABEL = new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric' });

function firstOfMonth(date: Date): Date {
	return new Date(date.getFullYear(), date.getMonth(), 1);
}
// #endregion

// #region Implementation
/**
 * «Mi mes de un vistazo» (P127 F4): la cifra del mes la entrega el servidor (`resumen`, INV-C19) y esta
 * pantalla solo la pinta; el calendario etiqueta cada día con palabras y el detalle sale de la marcación.
 */
@Component({
	selector: 'app-attendance-estudiante',
	standalone: true,
	imports: [
		EduMonthCalendar,
		EduPeriodNav,
		EduStateBlock,
		EduStatusChip,
		AttendanceStudentSummaryComponent,
		PageHeaderComponent,
	],
	templateUrl: './attendance-estudiante.component.html',
	styleUrl: './attendance-estudiante.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AttendanceEstudianteComponent implements OnInit {
	private asistenciaService = inject(AttendanceService);
	private attendanceDataService = inject(AttendanceDataService);
	private destroyRef = inject(DestroyRef);
	private asistenciaSignalR = inject(AttendanceSignalRService);

	/** Primer día del mes que se está viendo. */
	readonly month = signal<Date>(firstOfMonth(new Date()));
	readonly state = signal<LoadState>('loading');
	readonly response = signal<ResumenAsistencia | null>(null);
	readonly selected = signal<Date | null>(null);
	private readonly today = signal(new Date());

	// * Plan 27 · INV-C11: GRA_Orden del salón activo (lo trae el BE en ResumenAsistenciaDto).
	readonly graOrden = computed(() => this.response()?.graOrden ?? null);

	/** `true` si el estudiante NO está dentro del alcance biométrico (< umbral). */
	readonly fueraDeAlcance = computed(() => {
		const orden = this.graOrden();
		return typeof orden === 'number' && orden < UMBRAL_GRADO_ASISTENCIA_DIARIA;
	});

	readonly monthLabel = computed(() => MONTH_LABEL.format(this.month()));
	readonly monthName = computed(() => MONTH_NAME.format(this.month()));
	readonly resumen = computed(() => this.response()?.resumen ?? null);

	private readonly studentMonth = computed(() => {
		const response = this.response();
		const month = this.month();
		return buildStudentMonth({
			detalle: response?.detalle ?? [],
			feriados: response?.feriados,
			month: month.getMonth() + 1,
			year: month.getFullYear(),
			today: this.today(),
			estadoDiaSinRegistro: (date, keys) => this.attendanceDataService.estadoDiaSinRegistro(date, keys),
		});
	});

	readonly days = computed(() => this.studentMonth().days);
	readonly weekdays = computed(() => (this.studentMonth().hasWeekendRecord ? 'mon-sun' : 'mon-fri'));

	/** No se navega antes del inicio del registro ni más allá del mes actual. */
	readonly prevDisabled = computed(() => this.month().getTime() <= firstOfMonth(FECHA_INICIO_REGISTRO).getTime());
	readonly nextDisabled = computed(() => this.month().getTime() >= firstOfMonth(this.today()).getTime());

	ngOnInit(): void {
		this.load();
		this.setupSignalR();
	}

	private setupSignalR(): void {
		this.asistenciaSignalR.connect().catch((err) => {
			logger.warn('AttendanceEstudiante: No se pudo conectar a AsistenciaHub', err);
		});

		// * Reload the current month when a new attendance is registered today.
		this.asistenciaSignalR.asistenciaRegistrada$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
			if (this.month().getTime() === firstOfMonth(new Date()).getTime()) {
				logger.log('AttendanceEstudiante: Asistencia registrada vía SignalR → recargando');
				this.load();
			}
		});
	}

	private load(): void {
		const month = this.month();
		this.today.set(new Date());
		this.state.set('loading');

		this.asistenciaService
			.getMisAsistencias(month.getMonth() + 1, month.getFullYear())
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (response) => {
					this.response.set(response);
					this.state.set('ready');
					// * The most recent day with a record is the one the detail opens on.
					this.selected.set(this.days().filter((day) => !day.disabled).at(-1)?.date ?? null);
				},
				error: (err) => {
					logger.warn('AttendanceEstudiante: no se pudo cargar el mes', err);
					this.state.set('error');
				},
			});
	}

	/** Previous/next buttons and PageUp/PageDown in the calendar end up here. */
	goToMonth(target: Date): void {
		const min = firstOfMonth(FECHA_INICIO_REGISTRO).getTime();
		const max = firstOfMonth(new Date()).getTime();
		const next = Math.min(Math.max(firstOfMonth(target).getTime(), min), max);
		if (next === this.month().getTime()) return;
		this.month.set(new Date(next));
		this.load();
	}

	previousMonth(): void {
		const month = this.month();
		this.goToMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1));
	}

	nextMonth(): void {
		const month = this.month();
		this.goToMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1));
	}

	detailOf(day: EduCalendarDay): StudentDayDetail | null {
		return this.studentMonth().details.get(studentDayKey(day.date)) ?? null;
	}

	reload(): void {
		this.load();
	}
}
// #endregion
