import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { EduStatusTone } from './edu-status-tone';

export type EduStatusChipSize = 'md' | 'sm';

/**
 * Chip de estado estático. El `label` es el significado (obligatorio): el color solo lo refuerza,
 * así que sigue legible sin color. Para un estado interactivo en una matriz usar `edu-status-cell`.
 */
@Component({
	selector: 'edu-status-chip',
	standalone: true,
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<span
			class="edu-status-chip"
			[class.edu-status-chip--sm]="size() === 'sm'"
			[class.edu-status-chip--dashed]="dashed()"
			[attr.data-tone]="tone()"
		>
			{{ label() }}
		</span>
	`,
	styleUrl: './edu-status-chip.scss',
})
export class EduStatusChip {
	readonly label = input.required<string>();
	readonly tone = input<EduStatusTone>('neutral');
	readonly size = input<EduStatusChipSize>('md');
	/** Borde punteado: «sin registro». No reemplaza al texto. */
	readonly dashed = input(false);
}
