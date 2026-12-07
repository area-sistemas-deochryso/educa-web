import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { EduTag } from '@edu-ui';
import type { PasoAnio } from './configurar-anio.logic';

/**
 * Lo que se lee dentro del encabezado de cada panel del acordeón de «Configurar año»: número y título, la etiqueta de
 * estado y, con el paso plegado, un resumen de lo guardado. Va dentro de un botón: nada interactivo aquí.
 */
@Component({
	selector: 'app-cabecera-paso',
	standalone: true,
	imports: [EduTag],
	template: `
		<span class="cabecera__titulo">{{ paso().numero }}. {{ paso().titulo }}</span>
		<edu-tag [value]="paso().etiqueta" [severity]="paso().severidad" />
		@if (resumen(); as texto) {
			<span class="cabecera__resumen" data-testid="resumen-paso">{{ texto }}</span>
		}
	`,
	styles: `
		:host {
			display: flex;
			flex: 1 1 auto;
			flex-wrap: wrap;
			align-items: center;
			gap: 0.25rem 0.75rem;
			min-width: 0;
			min-height: 44px;
		}

		.cabecera__titulo {
			font-weight: 600;
		}

		.cabecera__resumen {
			flex-basis: 100%;
			font-size: 0.875rem;
			color: var(--text-color-secondary);
			overflow-wrap: anywhere;
		}

		@media (min-width: 641px) {
			.cabecera__resumen {
				flex-basis: auto;
			}
		}
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CabeceraPasoComponent {
	readonly paso = input.required<PasoAnio>();
	/** Solo con el paso plegado: abierto, el formulario ya muestra esos valores. */
	readonly resumen = input<string | null>(null);
}
