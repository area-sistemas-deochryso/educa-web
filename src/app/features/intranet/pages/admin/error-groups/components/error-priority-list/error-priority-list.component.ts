// #region Imports
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';

import { EduTag } from '@edu-ui';

import { getSeveridadSeverity } from '../../config';
import { ErrorGroupPareto } from '../../models';
// #endregion

const INITIAL_ROWS = 10;

/**
 * Cola de prioridad de los grupos activos: la misma data del Pareto como lista legible.
 * El orden es el del servidor (severidad × frecuencia × recencia) y cubre todos los activos.
 */
@Component({
	selector: 'app-error-priority-list',
	standalone: true,
	imports: [DatePipe, EduTag],
	templateUrl: './error-priority-list.component.html',
	styleUrl: './error-priority-list.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ErrorPriorityListComponent {
	readonly items = input<ErrorGroupPareto[]>([]);
	readonly loading = input(false);
	readonly failed = input(false);
	readonly groupSelected = output<ErrorGroupPareto>();

	protected readonly showAll = signal(false);
	protected readonly initialRows = INITIAL_ROWS;
	protected readonly getSeveridadSeverity = getSeveridadSeverity;
	protected readonly visible = computed(() =>
		this.showAll() ? this.items() : this.items().slice(0, INITIAL_ROWS),
	);

	protected toggleShowAll(): void {
		this.showAll.update((v) => !v);
	}
}
