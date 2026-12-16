import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { EduActionBar, EduButton, EduInputText, EduSelectButton } from '@edu-ui';
import { JUSTIFICATION_DETAIL_MAX_LENGTH, JUSTIFICATION_REASONS, buildJustification } from '@intranet-shared/services';

import type { RegisterCell } from '../../teacher-register.mapper';

export interface RegisterSelection {
	readonly estudianteId: number;
	readonly studentName: string;
	readonly cell: RegisterCell;
}

/** Detalle del día elegido y acción «Justificar» con motivo (`INV-AD11`). */
@Component({
	selector: 'app-teacher-register-detail',
	standalone: true,
	imports: [FormsModule, EduActionBar, EduButton, EduInputText, EduSelectButton],
	templateUrl: './teacher-register-detail.component.html',
	styleUrl: './teacher-register-detail.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TeacherRegisterDetailComponent {
	readonly selection = input<RegisterSelection | null>(null);
	readonly readOnly = input(false);
	readonly saving = input(false);

	/** Observación lista para enviar: `[Motivo] texto`, sin el prefijo que pone el servidor. */
	readonly justify = output<string>();
	readonly removeJustification = output<void>();
	readonly closed = output<void>();

	protected readonly reasons = [...JUSTIFICATION_REASONS];
	protected readonly maxLength = JUSTIFICATION_DETAIL_MAX_LENGTH;

	// * Motivo y texto vuelven al valor inicial al cambiar de celda.
	private readonly cellKey = computed(() => this.selection()?.cell.key ?? null);
	readonly reason = linkedSignal<string | null, string>({ source: this.cellKey, computation: () => 'Salud' });
	readonly detail = linkedSignal<string | null, string>({ source: this.cellKey, computation: () => '' });

	protected readonly summary = computed(() => {
		const selection = this.selection();
		if (!selection) return '';
		const { studentName, cell } = selection;
		return `${studentName} · ${cell.day.shortLabel} · ${cell.status?.label ?? ''}`;
	});

	submit(): void {
		this.justify.emit(buildJustification(this.reason(), this.detail()));
	}
}
