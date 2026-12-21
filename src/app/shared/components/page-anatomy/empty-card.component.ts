import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/**
 * Estado vacío de una página: tarjeta centrada con ✓, título, pista y acción.
 * Con `unknown` (el dato no cargó) cambia el ✓ por «?»: un fallo nunca se presenta como «en orden».
 * Contenido proyectado: acciones adicionales.
 */
@Component({
	selector: 'app-empty-card',
	standalone: true,
	template: `
		<span class="empty-card__mark" [class.empty-card__mark--unknown]="unknown()" aria-hidden="true">
			{{ unknown() ? '?' : '✓' }}
		</span>
		<h2 class="empty-card__title">{{ title() }}</h2>
		@if (hint()) {
			<p class="empty-card__hint">{{ hint() }}</p>
		}
		@if (actionLabel(); as label) {
			<button type="button" class="page-btn" (click)="action.emit()">{{ label }}</button>
		}
		<ng-content />
	`,
	styles: `
		:host {
			display: flex;
			flex-direction: column;
			align-items: center;
			gap: 8px;
			padding: 56px 32px;
			border: 1px solid var(--surface-card-border);
			border-radius: 12px;
			background: var(--surface-card);
			text-align: center;
		}

		.empty-card__mark {
			font-size: 1.75rem;
			font-weight: 700;
			color: var(--eduui-brand-success-text);
		}

		.empty-card__mark--unknown {
			color: var(--text-color-secondary);
		}

		.empty-card__title {
			margin: 0;
			font-size: 1.0625rem;
			font-weight: 600;
			color: var(--eduui-brand-ink);
		}

		.empty-card__hint {
			margin: 0;
			font-size: 0.8125rem;
			color: var(--text-color-secondary);
		}
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmptyCardComponent {
	readonly title = input.required<string>();
	readonly hint = input<string | null>(null);
	readonly actionLabel = input<string | null>(null);
	readonly unknown = input(false);
	readonly action = output<void>();
}
