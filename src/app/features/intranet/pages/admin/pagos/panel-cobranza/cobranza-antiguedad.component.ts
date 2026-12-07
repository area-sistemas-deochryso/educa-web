import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { PagosAgingTramo, PagosDinero } from '@data/models';
import { formatPorcentaje, formatSoles } from '../utils/pagos-format.util';
import { anchoRelativo } from './panel-cobranza.logic';

/**
 * Saldo vencido (cifra grande) y su antigüedad por tramos. Los tramos son los que ya calcula el BE (`AgingRule`): sin
 * cortes nuevos. La suma de los saldos de los tramos es el saldo vencido (mismas cuotas vencidas), así que cifra y gráfico
 * no se contradicen. El ancho de cada barra es relativo al mayor tramo; la cifra va en texto, no solo en la barra.
 */
@Component({
	selector: 'app-cobranza-antiguedad',
	standalone: true,
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<section class="card" aria-labelledby="h-aging">
			<h3 id="h-aging">Antigüedad de la deuda</h3>
			<p class="saldo" data-testid="saldo-vencido">{{ soles(dinero().saldoVencido) }}</p>
			<p class="saldo__texto">de saldo vencido</p>

			@if (dinero().saldoVencido > 0) {
				<ul class="tramos" aria-label="Saldo vencido por días de atraso">
					@for (t of tramos(); track t.etiqueta) {
						<li class="tramo">
							<div class="tramo__head">
								<span>{{ t.etiqueta }}</span>
								<span class="tramo__saldo">{{ soles(t.saldo) }}</span>
							</div>
							<div class="tramo__pista" aria-hidden="true">
								<div class="tramo__relleno" [style.width.%]="t.ancho"></div>
							</div>
							<span class="tramo__detalle">{{ t.cuotas }} cuotas · {{ t.alumnos }} alumnos</span>
						</li>
					}
				</ul>
			} @else {
				<p class="vacio">Sin deuda vencida a esta fecha.</p>
			}

			<p class="cobranza" data-testid="cobranza-dinero">
				Cobranza por dinero: <strong>{{ pct(dinero().porcentaje) }}</strong>
				<span class="cobranza__texto">
					({{ soles(dinero().cobradoDeLoExigible) }} de {{ soles(dinero().exigible) }} exigible)
				</span>
			</p>
		</section>
	`,
	styleUrl: './cobranza-antiguedad.component.scss',
})
export class CobranzaAntiguedadComponent {
	readonly aging = input.required<PagosAgingTramo[]>();
	readonly dinero = input.required<PagosDinero>();

	protected readonly pct = formatPorcentaje;
	protected readonly soles = formatSoles;

	protected readonly tramos = computed(() => {
		const tramos = this.aging();
		const maximo = Math.max(0, ...tramos.map((t) => t.saldo));
		return tramos.map((t) => ({ ...t, ancho: anchoRelativo(t.saldo, maximo) }));
	});
}
