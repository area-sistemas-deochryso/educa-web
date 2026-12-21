import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Contenedor de una página (ancho completo del contenedor del layout, sin padding horizontal propio): separa sus bloques 16px. No pinta título visible; `heading`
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
			max-width: none;
			margin: 0;
			padding: var(--page-container-pad-top, 24px) 0 24px;
		}

		/* Lectura estrecha: se centra cada bloque hijo, los bordes del contenedor no cambian. */
		:host(.page-container--narrow) > * {
			max-width: 980px;
			width: 100%;
			margin-inline: auto;
		}

		@media (max-width: 640px) {
			:host {
				padding: var(--page-container-pad-top, 16px) 0 16px;
			}
		}
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageContainerComponent {
	readonly heading = input<string | null>(null);
	/** Ancho del resumen (980px, centrado en un hijo interno) en vez del ancho completo. */
	readonly narrow = input(false);
}
