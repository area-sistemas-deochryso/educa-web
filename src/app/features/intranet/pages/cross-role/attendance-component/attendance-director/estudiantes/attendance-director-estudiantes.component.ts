import { ChangeDetectionStrategy, Component, signal, viewChild } from '@angular/core';

import { VIEW_MODE, ViewMode } from '@features/intranet/components/attendance/attendance-header/attendance-header.component';

import { ClassroomPanelComponent } from './classroom-panel/classroom-panel.component';
import { StudentsMonthComponent } from './month/students-month.component';

/** Vista «Estudiantes» del director: panel por salones en modo día, un estudiante en modo mes. */
@Component({
	selector: 'app-attendance-director-estudiantes',
	standalone: true,
	imports: [ClassroomPanelComponent, StudentsMonthComponent],
	template: `
		@if (mode() === month) {
			<app-students-month />
		} @else {
			<app-classroom-panel />
		}
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AttendanceDirectorEstudiantesComponent {
	protected readonly month = VIEW_MODE.Mes;
	readonly mode = signal<ViewMode>(VIEW_MODE.Dia);

	private readonly dayPanel = viewChild(ClassroomPanelComponent);
	private readonly monthView = viewChild(StudentsMonthComponent);

	setViewMode(mode: ViewMode): void {
		this.mode.set(mode);
	}

	reload(): void {
		this.dayPanel()?.reload();
		this.monthView()?.reload();
	}
}
