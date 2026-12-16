import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { EduButton, EduDialog, EduInputText } from '@edu-ui';

/** Mínimo que exige el servidor para reabrir un día pasado (`INV-AD10`). */
const MIN_LENGTH = 10;

/** Observación para reabrir un día que ya pasó. */
@Component({
	selector: 'app-reopen-dialog',
	standalone: true,
	imports: [FormsModule, EduButton, EduDialog, EduInputText],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<edu-dialog
			header="Reabrir el día"
			[visible]="visible()"
			(visibleChange)="!$event && closed.emit()"
			[modal]="true"
			[style]="{ width: '28rem', maxWidth: '95vw' }"
			appendTo="body"
		>
			<form class="form" (ngSubmit)="submit()">
				<label for="reopen-note">Por qué se reabre (mínimo {{ minLength }} caracteres)</label>
				<input
					eduInputText
					id="reopen-note"
					type="text"
					name="note"
					maxlength="500"
					[ngModel]="note()"
					(ngModelChange)="note.set($event)"
				/>
				<div class="form__actions">
					<edu-button label="Cancelar" severity="secondary" [text]="true" (click)="closed.emit()" />
					<edu-button type="submit" label="Reabrir" [disabled]="!valid()" />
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

		.form__actions {
			display: flex;
			justify-content: flex-end;
			gap: 0.5rem;
		}
	`,
})
export class ReopenDialogComponent {
	readonly visible = input(false);

	readonly confirmed = output<string>();
	readonly closed = output<void>();

	protected readonly minLength = MIN_LENGTH;
	readonly note = linkedSignal<boolean, string>({ source: this.visible, computation: () => '' });
	readonly valid = computed(() => this.note().trim().length >= MIN_LENGTH);

	submit(): void {
		if (this.valid()) this.confirmed.emit(this.note().trim());
	}
}
