import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { EduGridNav, EduStatusCell } from '@edu-ui';

import type { RegisterDay, RegisterRow } from '../../teacher-register.mapper';

/** Matriz estudiantes × días del mes. Solo pinta lo que armó el mapper. */
@Component({
	selector: 'app-teacher-register-grid',
	standalone: true,
	imports: [EduGridNav, EduStatusCell],
	templateUrl: './teacher-register-grid.component.html',
	styleUrl: './teacher-register-grid.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TeacherRegisterGridComponent {
	readonly days = input.required<readonly RegisterDay[]>();
	readonly rows = input.required<readonly RegisterRow[]>();
	readonly selectedKey = input<string | null>(null);
	readonly caption = input.required<string>();
	readonly cellPressed = output<string>();
}
