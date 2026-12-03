// #region Imports
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EduSelect, EduTooltip } from '@edu-ui';
import {
	AttendanceMark,
	AttendanceStatus,
	CombinedAttendanceDay,
	CombinedAttendanceTable,
	MonthOption,
} from '@features/intranet/pages/cross-role/attendance-component/models/attendance.types';
import {
	DAY_HEADERS,
	MONTH_OPTIONS,
	getStatusClass,
} from '@features/intranet/pages/cross-role/attendance-component/config/attendance.constants';
import { AttendanceTemporalNavComponent } from '../attendance-temporal-nav/attendance-temporal-nav.component';

// #endregion
// #region Types
/** Statuses shown in the counter rows (pending/unrecorded are left out). */
const COUNTED_STATUSES = ['A', 'T', 'F', 'J'] as const;

const STATUS_LABELS: Record<AttendanceStatus, string> = {
	A: 'Asistió',
	T: 'Tardanza',
	F: 'Falta',
	J: 'Justificado',
	'-': 'Pendiente',
	X: 'Sin registro',
};

/** Time split so the period ("a. m.") can drop to its own line on narrow cells. */
export interface SplitTime {
	time: string;
	period: string;
}

// #endregion
// #region Implementation
/**
 * Monthly calendar where each day shows the entry (left half) and the exit (right half)
 * with their own status color and time. Reusable for any role that has both tables.
 */
@Component({
	selector: 'app-attendance-combined-heatmap',
	standalone: true,
	imports: [FormsModule, EduSelect, EduTooltip, AttendanceTemporalNavComponent],
	templateUrl: './attendance-combined-heatmap.component.html',
	styleUrl: './attendance-combined-heatmap.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AttendanceCombinedHeatmapComponent {
	readonly table = input.required<CombinedAttendanceTable>();
	readonly icon = input<string>('pi pi-calendar');

	readonly monthChange = output<number>();

	readonly monthOptions: MonthOption[] = MONTH_OPTIONS;
	readonly countedStatuses = COUNTED_STATUSES;
	readonly getStatusClass = getStatusClass;
	readonly monthSelectVisible = signal(false);

	// * 5 columns (Mon-Fri) or 6 when the month has a Saturday record (INV-C14).
	readonly dayHeaders = computed(() => this.table().dayHeaders ?? DAY_HEADERS);

	readonly currentMonthDate = computed(() => {
		const t = this.table();
		return new Date(t.selectedYear, t.selectedMonth - 1, 1);
	});

	onPreviousMonth(): void {
		const month = this.table().selectedMonth;
		this.monthChange.emit(month === 1 ? 12 : month - 1);
	}

	onNextMonth(): void {
		const month = this.table().selectedMonth;
		this.monthChange.emit(month === 12 ? 1 : month + 1);
	}

	onMonthSelected(month: number): void {
		this.monthSelectVisible.set(false);
		this.monthChange.emit(month);
	}

	toggleMonthSelect(): void {
		this.monthSelectVisible.update((visible) => !visible);
	}

	/** A half shows its letter only for real marks: '-' renders "—", 'X' renders nothing. */
	hasMark(mark: AttendanceMark): boolean {
		return mark.status !== '-' && mark.status !== 'X';
	}

	splitTime(hora: string | null): SplitTime | null {
		if (!hora) return null;
		const [time, ...rest] = hora.trim().split(/\s+/);
		return { time, period: rest.join(' ') };
	}

	dayTooltip(day: CombinedAttendanceDay): string {
		if (!day.date) return '';
		const dateStr = new Intl.DateTimeFormat('es-PE', {
			weekday: 'short',
			day: 'numeric',
			month: 'short',
		}).format(day.date);
		return [
			dateStr,
			`Ingreso: ${this.markLabel(day.ingreso)}`,
			`Salida: ${this.markLabel(day.salida)}`,
		].join(' · ');
	}

	private markLabel(mark: AttendanceMark): string {
		const label = STATUS_LABELS[mark.status] ?? '';
		return mark.hora ? `${label} ${mark.hora}` : label;
	}
}
// #endregion
