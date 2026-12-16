import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { EduButton, EduDialog, EduInputText, EduSelectButton } from '@edu-ui';
import { JUSTIFICATION_DETAIL_MAX_LENGTH, JUSTIFICATION_REASONS, buildJustification } from '@intranet-shared/services';

import type { StudentRow } from '../../classroom-panel.models';

/** Motivo de la justificación de un estudiante (`INV-AD11`), con el mismo catálogo que usa el profesor. */
@Component({
	selector: 'app-justify-dialog',
	standalone: true,
	imports: [FormsModule, EduButton, EduDialog, EduInputText, EduSelectButton],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<edu-dialog
			header="Justificar asistencia"
			[visible]="!!row()"
			(visibleChange)="!$event && closed.emit()"
			[modal]="true"
			[style]="{ width: '28rem', maxWidth: '95vw' }"
			appendTo="body"
		>
			<form class="form" (ngSubmit)="submit()">
				<p class="form__student">{{ row()?.nombre }}</p>
				<edu-select-button
					name="reason"
					[options]="reasons"
					[ngModel]="reason()"
					(ngModelChange)="reason.set($event)"
					[allowEmpty]="false"
					[pt]="{ root: { 'aria-label': 'Motivo' } }"
				/>
				<input
					eduInputText
					type="text"
					name="detail"
					aria-label="Detalle de la justificación (opcional)"
					placeholder="Detalle (opcional)"
					[maxlength]="maxLength"
					[ngModel]="detail()"
					(ngModelChange)="detail.set($event)"
				/>
				<div class="form__actions">
					<edu-button label="Cancelar" severity="secondary" [text]="true" (click)="closed.emit()" />
					<edu-button type="submit" label="Justificar" icon="pi pi-check" />
				</div>
			</form>
		</edu-dialog>
	`,
	styles: `
		.form {
			display: flex;
			flex-direction: column;
			gap: 0.75rem;
		}

		.form__student {
			margin: 0;
			font-weight: 600;
		}

		.form__actions {
			display: flex;
			justify-content: flex-end;
			gap: 0.5rem;
		}
	`,
})
export class JustifyDialogComponent {
	/** `null` = cerrado. */
	readonly row = input<StudentRow | null>(null);

	readonly confirmed = output<string>();
	readonly closed = output<void>();

	protected readonly reasons = [...JUSTIFICATION_REASONS];
	protected readonly maxLength = JUSTIFICATION_DETAIL_MAX_LENGTH;

	// * Motivo y texto vuelven al valor inicial al abrir para otro estudiante.
	private readonly key = computed(() => this.row()?.estudianteId ?? null);
	readonly reason = linkedSignal<number | null, string>({ source: this.key, computation: () => 'Salud' });
	readonly detail = linkedSignal<number | null, string>({ source: this.key, computation: () => '' });

	submit(): void {
		this.confirmed.emit(buildJustification(this.reason(), this.detail()));
	}
}
