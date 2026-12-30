// #region Imports
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
// #endregion

export interface OpcionFicha<T extends string = string> {
	valor: T;
	etiqueta: string;
}

/**
 * Selector rápido de la ficha: un grupo de botones grandes (sin menú desplegable) para tablet y PC. Sirve para
 * «Cuenta con» (varios a la vez), «Vive con», responsable económico y método de pago (uno; tocar el activo lo quita).
 * Presentacional: no decide nada, emite `elegir` con el valor tocado y el padre aplica la regla.
 * Accesible: `role="group"` con nombre, cada botón con `aria-pressed`, foco visible, 44 px de alto.
 */
@Component({
	selector: 'app-ficha-opciones',
	standalone: true,
	template: `
		<div class="opciones" role="group" [attr.aria-labelledby]="etiquetaId()" [attr.data-testid]="testid()">
			@for (o of opciones(); track o.valor) {
				<button
					type="button"
					class="opciones__boton"
					[class.opciones__boton--activo]="estaActiva(o.valor)"
					[attr.aria-pressed]="estaActiva(o.valor)"
					[attr.data-testid]="testid() + '-' + o.valor.toLowerCase()"
					[disabled]="deshabilitado()"
					(click)="elegir.emit(o.valor)"
				>
					@if (estaActiva(o.valor)) {
						<i class="pi pi-check" aria-hidden="true"></i>
					}
					{{ o.etiqueta }}
				</button>
			}
		</div>
	`,
	styles: `
		.opciones {
			display: flex;
			flex-wrap: wrap;
			gap: 0.5rem;
		}
		.opciones__boton {
			display: inline-flex;
			align-items: center;
			justify-content: center;
			gap: 0.375rem;
			min-height: 2.75rem;
			min-width: 4.25rem;
			padding: 0 0.75rem;
			border: 1px solid var(--surface-400);
			border-radius: var(--border-radius, 6px);
			background: transparent;
			color: var(--text-color);
			font: inherit;
			font-size: 0.875rem;
			font-weight: 600;
			cursor: pointer;
		}
		.opciones__boton--activo {
			border-color: var(--primary-color);
			background: color-mix(in srgb, var(--primary-color) 15%, transparent);
		}
		.opciones__boton:focus-visible {
			outline: 2px solid var(--primary-color);
			outline-offset: 2px;
		}
		.opciones__boton:disabled {
			opacity: 0.6;
			cursor: not-allowed;
		}
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FichaOpcionesComponent {
	readonly opciones = input.required<readonly OpcionFicha[]>();
	/** Valores activos: uno (`string`), varios (`string[]`) o ninguno (`null`). */
	readonly activos = input<string | readonly string[] | null>(null);
	/** Id del elemento que nombra el grupo (`aria-labelledby`). */
	readonly etiquetaId = input.required<string>();
	readonly testid = input.required<string>();
	readonly deshabilitado = input(false);

	readonly elegir = output<string>();

	protected estaActiva(valor: string): boolean {
		const a = this.activos();
		if (a === null) return false;
		return typeof a === 'string' ? a === valor : a.includes(valor);
	}
}
