import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Contenedor centrado de una página: separa sus bloques 16px. No pinta título visible; `heading`
 * queda como `h1` solo para lectores de pantalla.
 *
 * `--page-container-pad-top` lo fija quien ya puso algo encima (el shell con sus píldoras).
 */
@Component({
	selector: 'app-page-container',
	standalone: true,
	template: `
		@if (heading(); as text) {
			<h1 class="sr-only">{{ text }}</h1>
		}
		<ng-content />
	`,
	host: { '[class.page-container--narrow]': 'narrow()' },
	styles: `
		:host {
			display: flex;
			flex-direction: column;
			gap: 16px;
			box-sizing: border-box;
			width: 100%;
			max-width: 1180px;
			margin: 0 auto;
			padding: var(--page-container-pad-top, 24px) 32px 24px;
		}

		:host(.page-container--narrow) {
			max-width: 980px;
		}

		@media (max-width: 640px) {
			:host {
				padding: var(--page-container-pad-top, 16px) 16px 16px;
			}
		}
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageContainerComponent {
	readonly heading = input<string | null>(null);
	/** Ancho del resumen (980px) en vez del de las páginas de trabajo (1180px). */
	readonly narrow = input(false);
}
