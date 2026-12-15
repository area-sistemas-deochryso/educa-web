import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { EduStatusDescriptor } from './edu-status-tone';

/**
 * Celda-botón de una matriz (letra + tono). El nombre accesible (`label`) es obligatorio y debe
 * incluir quién/cuándo y el estado en palabras («Estudiante 07, mar 17: Falta»): la letra y el
 * color solos no bastan. «Sin registro» (sin letra) se dibuja con borde punteado pero también se nombra.
 */
@Component({
	selector: 'edu-status-cell',
	standalone: true,
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<button
			type="button"
			class="edu-status-cell"
			[class.edu-status-cell--selected]="selected()"
			[class.edu-status-cell--empty]="!status().letter"
			[attr.data-tone]="status().tone"
			[attr.aria-label]="label()"
			[attr.aria-pressed]="selected()"
			[disabled]="disabled()"
			(click)="pressed.emit()"
		>
			<span class="edu-status-cell__letter" aria-hidden="true">{{ status().letter ?? '' }}</span>
		</button>
	`,
	styleUrl: './edu-status-cell.scss',
})
export class EduStatusCell {
	readonly status = input.required<EduStatusDescriptor>();
	readonly label = input.required<string>();
	readonly selected = input(false);
	readonly disabled = input(false);
	readonly pressed = output<void>();
}
