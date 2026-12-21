import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { ChipTone, ToneChipComponent } from './tone-chip.component';

/**
 * Tarjeta de una lista seleccionable: título, una línea de contexto y el estado a la derecha.
 * Contenido proyectado: texto extra bajo la línea de contexto (sin controles: va dentro de un botón).
 */
@Component({
	selector: 'app-list-card',
	standalone: true,
	imports: [ToneChipComponent],
	template: `
		<button
			type="button"
			class="list-card"
			[class.list-card--selected]="selected()"
			[attr.aria-current]="selected() ? 'true' : null"
			(click)="activate.emit()"
		>
			<span class="list-card__body">
				<span class="list-card__title">{{ title() }}</span>
				@if (meta()) {
					<span class="list-card__meta">{{ meta() }}</span>
				}
				<ng-content />
			</span>
			@if (chip(); as label) {
				<app-tone-chip [label]="label" [tone]="chipTone()" />
			}
		</button>
	`,
	styles: `
		:host {
			display: block;
			min-width: 0;
		}

		.list-card {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 8px;
			width: 100%;
			min-height: 44px;
			padding: 12px 14px;
			border: 1px solid var(--surface-card-border);
			border-radius: 10px;
			background: var(--surface-card);
			color: var(--eduui-brand-ink);
			font: inherit;
			text-align: left;
			cursor: pointer;
		}

		.list-card:hover {
			border-color: var(--eduui-brand-primary-soft-border);
		}

		.list-card:focus-visible {
			outline: 2px solid var(--eduui-brand-primary-text);
			outline-offset: 2px;
		}

		/* El padding compensa el borde de 2px: la tarjeta no salta al seleccionarla. */
		.list-card--selected,
		.list-card--selected:hover {
			padding: 11px 13px;
			border: 2px solid var(--eduui-brand-primary-text);
		}

		.list-card__body {
			display: flex;
			flex: 1 1 200px;
			flex-direction: column;
			gap: 2px;
			min-width: 0;
			overflow-wrap: anywhere;
		}

		.list-card__title {
			font-size: 0.875rem;
			font-weight: 600;
		}

		.list-card__meta {
			font-size: 0.75rem;
			color: var(--text-color-secondary);
		}
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListCardComponent {
	readonly title = input.required<string>();
	readonly meta = input<string | null>(null);
	readonly chip = input<string | null>(null);
	readonly chipTone = input<ChipTone>('neutral');
	readonly selected = input(false);
	readonly activate = output<void>();
}
