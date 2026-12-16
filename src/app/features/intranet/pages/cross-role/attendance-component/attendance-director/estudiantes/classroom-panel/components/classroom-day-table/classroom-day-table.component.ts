import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { EDU_ATTENDANCE_STATUS, EduButton, EduInputText, EduStatusChip } from '@edu-ui';
import { FormatTimePipe } from '@intranet-shared/pipes';

import { FILTER_ORDER, StudentFilter, StudentRow } from '../../classroom-panel.models';

/** Estudiantes de un salón en un día: estados como filtros, estado escrito y «Justificar» por fila. */
@Component({
	selector: 'app-classroom-day-table',
	standalone: true,
	imports: [FormsModule, EduButton, EduInputText, EduStatusChip, FormatTimePipe],
	templateUrl: './classroom-day-table.component.html',
	styleUrl: './classroom-day-table.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClassroomDayTableComponent {
	readonly rows = input.required<StudentRow[]>();
	/** Al cambiar de salón se limpian el filtro y la búsqueda. */
	readonly salonId = input.required<number>();
	readonly readOnly = input(false);
	readonly saving = input(false);

	readonly justify = output<StudentRow>();
	readonly removeJustification = output<StudentRow>();

	protected readonly statuses = EDU_ATTENDANCE_STATUS;
	readonly filter = linkedSignal<number, StudentFilter>({ source: this.salonId, computation: () => 'all' });
	readonly search = linkedSignal<number, string>({ source: this.salonId, computation: () => '' });

	protected readonly chips = computed(() => {
		const rows = this.rows();
		return [
			{ key: 'all' as StudentFilter, label: 'Todos', count: rows.length },
			...FILTER_ORDER.map((key) => ({
				key: key as StudentFilter,
				label: EDU_ATTENDANCE_STATUS[key].label,
				count: rows.filter((r) => r.status === key).length,
			})),
		];
	});

	readonly visibleRows = computed(() => {
		const filter = this.filter();
		const term = this.search().trim().toLowerCase();
		return this.rows().filter(
			(r) =>
				(filter === 'all' || r.status === filter) &&
				(!term || r.nombre.toLowerCase().includes(term) || r.dni.toLowerCase().includes(term)),
		);
	});
}
