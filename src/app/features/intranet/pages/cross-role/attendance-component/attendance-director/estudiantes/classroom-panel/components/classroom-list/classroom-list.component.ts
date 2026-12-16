import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { EduSelectButton, EduStackedBar } from '@edu-ui';
import { RevisionDiaSalon } from '@data/models';

import { ClassroomSort, classroomSegments } from '../../classroom-panel.models';

/** Salones del día con su barra por estado. En pantallas angostas se pliega para no empujar la tabla. */
@Component({
	selector: 'app-classroom-list',
	standalone: true,
	imports: [FormsModule, EduSelectButton, EduStackedBar],
	templateUrl: './classroom-list.component.html',
	styleUrl: './classroom-list.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClassroomListComponent {
	readonly salons = input.required<RevisionDiaSalon[]>();
	readonly selectedId = input<number | null>(null);
	readonly sort = input.required<ClassroomSort>();

	readonly picked = output<number>();
	readonly sortChange = output<ClassroomSort>();

	protected readonly sortOptions: { label: string; value: ClassroomSort }[] = [
		{ label: 'Más pendientes', value: 'pending' },
		{ label: 'Por grado', value: 'grade' },
	];
	protected readonly open = signal(false);
	protected readonly selectedName = computed(
		() => this.salons().find((s) => s.salonId === this.selectedId())?.nombreSalon ?? '',
	);
	protected readonly items = computed(() => this.salons().map((salon) => ({ salon, segments: classroomSegments(salon) })));

	protected pick(salonId: number): void {
		this.open.set(false);
		this.picked.emit(salonId);
	}
}
