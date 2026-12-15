import { NgTemplateOutlet } from '@angular/common';
import {
	afterNextRender,
	ChangeDetectionStrategy,
	Component,
	computed,
	contentChild,
	ElementRef,
	inject,
	Injector,
	input,
	model,
	TemplateRef,
	viewChild,
} from '@angular/core';
import { EduGridNav } from '../grid-nav/edu-grid-nav';
import type { EduStatusDescriptor } from '../status-chip/edu-status-tone';

export type EduCalendarWeekdays = 'mon-fri' | 'mon-sun';

export interface EduCalendarDay {
	readonly date: Date;
	/** Etiqueta accesible completa del día, p. ej. «17 de marzo: Falta». Una sola por día. */
	readonly label: string;
	/** Texto corto visible bajo el número (opcional). */
	readonly secondary?: string;
	readonly status?: EduStatusDescriptor;
	readonly disabled?: boolean;
}

interface CalendarCell {
	readonly date: Date;
	readonly day: number;
	readonly entry: EduCalendarDay | null;
}

const WEEKDAYS = [
	{ short: 'L', name: 'lunes' },
	{ short: 'M', name: 'martes' },
	{ short: 'X', name: 'miércoles' },
	{ short: 'J', name: 'jueves' },
	{ short: 'V', name: 'viernes' },
	{ short: 'S', name: 'sábado' },
	{ short: 'D', name: 'domingo' },
] as const;

const MONTH_LABEL = new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric' });

function dayKey(date: Date): string {
	return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function sameDay(a: Date | null, b: Date | null): boolean {
	return !!a && !!b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/**
 * Calendario mensual para *recorrer* registros de un mes (no para elegir una fecha: eso es `edu-datepicker`).
 * Solo se pueden enfocar los días con datos; el resto es decorativo (`aria-hidden`). El panel de detalle
 * del día seleccionado lo proyecta la página con `<ng-template #detail let-day>`.
 * Teclado: flechas/Home/End (`eduGridNav`), `PageUp`/`PageDown` cambian de mes (también si el foco quedó
 * en el contenedor porque el mes nuevo aún no tiene datos).
 */
@Component({
	selector: 'edu-month-calendar',
	standalone: true,
	imports: [NgTemplateOutlet, EduGridNav],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<div
			class="edu-month-calendar"
			#root
			tabindex="-1"
			(keydown.pageup)="onPage($event, -1)"
			(keydown.pagedown)="onPage($event, 1)"
		>
			<div
				class="edu-month-calendar__grid"
				role="grid"
				eduGridNav
				[attr.aria-label]="gridLabel()"
			>
				<div class="edu-month-calendar__row" role="row">
					@for (weekday of headers(); track weekday.name) {
						<div class="edu-month-calendar__head" role="columnheader">
							<span aria-hidden="true">{{ weekday.short }}</span>
							<span class="edu-month-calendar__sr">{{ weekday.name }}</span>
						</div>
					}
				</div>
				@for (week of weeks(); track $index) {
					<div class="edu-month-calendar__row" role="row">
						@for (cell of week; track $index) {
							@if (cell && cell.entry; as entry) {
								<div class="edu-month-calendar__cell" role="gridcell">
									<button
										type="button"
										class="edu-month-calendar__day"
										[attr.data-day]="cell.day"
										[attr.data-tone]="entry.status?.tone"
										[attr.aria-label]="entry.label"
										[attr.aria-pressed]="isSelected(cell.date)"
										[class.edu-month-calendar__day--selected]="isSelected(cell.date)"
										[disabled]="entry.disabled"
										(click)="selected.set(cell.date)"
									>
										<span class="edu-month-calendar__num" aria-hidden="true">{{ cell.day }}</span>
										@if (entry.status?.letter; as letter) {
											<span class="edu-month-calendar__mark" aria-hidden="true">{{ letter }}</span>
										}
										@if (entry.secondary) {
											<span class="edu-month-calendar__secondary" aria-hidden="true">{{ entry.secondary }}</span>
										}
									</button>
								</div>
							} @else {
								<div class="edu-month-calendar__cell edu-month-calendar__cell--blank" role="gridcell" aria-hidden="true">
									@if (cell) {
										<span class="edu-month-calendar__num">{{ cell.day }}</span>
									}
								</div>
							}
						}
					</div>
				}
			</div>

			<div class="edu-month-calendar__detail" aria-live="polite">
				@if (detailTemplate(); as template) {
					@if (selectedEntry(); as entry) {
						<ng-container [ngTemplateOutlet]="template" [ngTemplateOutletContext]="{ $implicit: entry }" />
					}
				}
			</div>
		</div>
	`,
	styleUrl: './edu-month-calendar.scss',
})
export class EduMonthCalendar {
	/** Mes visible (cualquier día del mes). Se cambia con `PageUp/PageDown` o desde afuera. */
	readonly month = model.required<Date>();
	readonly days = input<readonly EduCalendarDay[]>([]);
	readonly weekdays = input<EduCalendarWeekdays>('mon-sun');
	readonly selected = model<Date | null>(null);
	readonly ariaLabel = input('Calendario mensual');

	protected readonly detailTemplate = contentChild<TemplateRef<{ $implicit: EduCalendarDay }>>('detail');
	private readonly root = viewChild<ElementRef<HTMLElement>>('root');
	private readonly injector = inject(Injector);

	protected readonly columns = computed(() => (this.weekdays() === 'mon-fri' ? 5 : 7));
	protected readonly headers = computed(() => WEEKDAYS.slice(0, this.columns()));
	protected readonly gridLabel = computed(() => `${this.ariaLabel()}, ${MONTH_LABEL.format(this.month())}`);

	protected readonly selectedEntry = computed(() => {
		const selected = this.selected();
		return this.days().find((d) => sameDay(d.date, selected)) ?? null;
	});

	protected readonly weeks = computed<(CalendarCell | null)[][]>(() => {
		const month = this.month();
		const year = month.getFullYear();
		const monthIndex = month.getMonth();
		const columns = this.columns();
		const byDay = new Map(this.days().map((d) => [dayKey(d.date), d]));
		const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
		const offset = (new Date(year, monthIndex, 1).getDay() + 6) % 7;

		const weeks: (CalendarCell | null)[][] = [];
		for (let day = 1; day <= daysInMonth; day++) {
			const date = new Date(year, monthIndex, day);
			const column = (date.getDay() + 6) % 7;
			if (column >= columns) continue;
			const weekIndex = Math.floor((day - 1 + offset) / 7);
			weeks[weekIndex] ??= new Array<CalendarCell | null>(columns).fill(null);
			weeks[weekIndex][column] = { date, day, entry: byDay.get(dayKey(date)) ?? null };
		}
		return weeks.filter((week) => !!week);
	});

	protected isSelected(date: Date): boolean {
		return sameDay(date, this.selected());
	}

	protected onPage(event: Event, delta: 1 | -1): void {
		event.preventDefault();
		const current = this.month();
		const focusedDay = Number((document.activeElement as HTMLElement | null)?.dataset?.['day']) || 1;
		this.month.set(new Date(current.getFullYear(), current.getMonth() + delta, 1));
		afterNextRender(() => this.restoreFocus(focusedDay), { injector: this.injector });
	}

	/** El día equivalente del mes nuevo, o el contenedor si ese día no existe o aún no tiene datos. */
	private restoreFocus(day: number): void {
		const root = this.root()?.nativeElement;
		if (!root) return;
		const lastDay = new Date(this.month().getFullYear(), this.month().getMonth() + 1, 0).getDate();
		const target = root.querySelector<HTMLElement>(`button[data-day="${Math.min(day, lastDay)}"]:not(:disabled)`);
		(target ?? root).focus();
	}
}
