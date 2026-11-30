import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { PagosConteos } from '@data/models';
import { totalExclusivo } from './panel-cobranza.logic';

/** Qué cuenta cada cifra. Una sola fuente: la frase junto a cada tarjeta (escritorio) y la ayuda plegable (móvil). */
const FRASES = {
	total: 'Matriculados con al menos un cargo del año. No incluye a los «sin cargos».',
	parcial: 'Incluye adelanto parcial de una cuota que aún no vence.',
	sinConfirmar: 'Un cargo «sin dato» nunca cuenta como deuda.',
	sinCargos:
		'Matriculados a quienes aún no se les generó ningún cargo del año: no se les cobró nada, por eso no cuentan como «al día» ni en el porcentaje.',
} as const;

/**
 * Conteos por categoría. Al día / parcial / con deuda son exclusivos y suman los matriculados **con cargos**
 * (`matriculados − sinCargos`). «Sin cargos» es una cifra aparte: no se cobró nada, así que no es «al día» y queda
 * fuera de ese total (xrepo-123 F4). «Con datos sin confirmar» es transversal (INV-PG14).
 *
 * Reparto (A3-P06): las cuatro categorías exclusivas en una fila y las dos aparte en otra, sin huecos. En móvil (A3-P05)
 * las seis cifras van en dos columnas y las frases largas pasan a una ayuda plegable («Qué significa cada cifra»).
 */
@Component({
	selector: 'app-cobranza-conteos',
	standalone: true,
	imports: [RouterLink],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<section aria-label="Alumnos por situación de pago">
			<h3 class="title">Alumnos por situación de pago</h3>
			<ul class="row row--exclusivas" aria-label="Categorías exclusivas">
				<li class="chip chip--total" data-testid="total">
					<strong>{{ total() }}</strong> Con cargos
					<small class="chip__frase">{{ frases.total }}</small>
				</li>
				<li class="chip chip--ok"><strong>{{ conteos().alDia }}</strong> Al día</li>
				<li class="chip chip--partial">
					<strong>{{ conteos().pagoParcial }}</strong> Pago parcial
					<small class="chip__frase">{{ frases.parcial }}</small>
				</li>
				<li class="chip chip--debt"><strong>{{ conteos().conDeuda }}</strong> Con deuda</li>
			</ul>
			<p class="note">Aparte, sin sumar a los «con cargos»:</p>
			<ul class="row row--aparte" aria-label="Conteos transversales">
				<li class="chip chip--aside" data-testid="sin-confirmar">
					<strong>{{ conteos().conDatosSinConfirmar }}</strong> Con datos sin confirmar
					<small class="chip__frase">{{ frases.sinConfirmar }}</small>
				</li>
				<li class="chip chip--aside" data-testid="sin-cargos">
					<strong>{{ conteos().sinCargos }}</strong> Sin cargos
					<small class="chip__frase">{{ frases.sinCargos }}</small>
					@if (conteos().sinCargos > 0) {
						<a class="chip__link" routerLink="/intranet/admin/pagos/consistencia">Ver quiénes son</a>
					}
				</li>
			</ul>

			<details class="ayuda" data-testid="ayuda-cifras">
				<summary>Qué significa cada cifra</summary>
				<dl>
					<dt>Con cargos</dt>
					<dd>{{ frases.total }}</dd>
					<dt>Pago parcial</dt>
					<dd>{{ frases.parcial }}</dd>
					<dt>Con datos sin confirmar</dt>
					<dd>{{ frases.sinConfirmar }}</dd>
					<dt>Sin cargos</dt>
					<dd>{{ frases.sinCargos }}</dd>
				</dl>
			</details>
		</section>
	`,
	styles: `
		.title {
			margin: 0 0 0.5rem;
			font-size: 1.0625rem;
			font-weight: 600;
		}
		.row {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 0.625rem;
			align-items: start;
			list-style: none;
			margin: 0 0 0.5rem;
			padding: 0;
		}
		@media (min-width: 900px) {
			.row--exclusivas {
				grid-template-columns: repeat(4, minmax(0, 1fr));
			}
		}
		.chip {
			display: flex;
			flex-wrap: wrap;
			align-items: baseline;
			gap: 0.375rem;
			min-width: 0;
			padding: 0.375rem 0.875rem;
			border-radius: 16px;
			border: 1px solid var(--surface-300);
			font-size: 0.875rem;
		}
		.chip strong {
			font-size: 1rem;
			font-variant-numeric: tabular-nums;
		}
		.chip small {
			flex-basis: 100%;
			font-size: 0.75rem;
			color: var(--text-color-secondary);
		}
		.chip--total {
			border-color: var(--blue-700, #1d4ed8);
			background: var(--blue-700, #1d4ed8);
			color: #fff;
		}
		.chip--total small {
			color: inherit;
		}
		.chip--ok {
			border-color: var(--green-500);
			background: color-mix(in srgb, var(--green-500) 15%, transparent);
		}
		.chip--partial {
			border-color: var(--yellow-500);
			background: color-mix(in srgb, var(--yellow-500) 15%, transparent);
		}
		.chip--debt {
			border-color: var(--red-500);
			background: color-mix(in srgb, var(--red-500) 15%, transparent);
		}
		.chip--aside {
			border-style: dashed;
		}
		.chip__link {
			flex-basis: 100%;
			font-size: 0.8125rem;
		}
		.note {
			margin: 0.5rem 0;
			font-size: 0.8125rem;
			color: var(--text-color-secondary);
		}

		/* La ayuda plegable solo existe en móvil: en escritorio las frases van junto a cada tarjeta. */
		.ayuda {
			display: none;
		}
		@media (max-width: 640px) {
			.chip__frase {
				display: none;
			}
			.chip {
				padding: 0.5rem 0.75rem;
			}
			.ayuda {
				display: block;
				margin-top: 0.25rem;
				font-size: 0.8125rem;
			}
			.ayuda summary {
				min-height: 2.75rem;
				display: flex;
				align-items: center;
				cursor: pointer;
				font-weight: 600;
			}
			.ayuda dt {
				font-weight: 600;
				margin-top: 0.5rem;
			}
			.ayuda dd {
				margin: 0;
				color: var(--text-color-secondary);
			}
		}
	`,
})
export class CobranzaConteosComponent {
	readonly conteos = input.required<PagosConteos>();

	protected readonly frases = FRASES;
	protected readonly total = computed(() => totalExclusivo(this.conteos()));
}
