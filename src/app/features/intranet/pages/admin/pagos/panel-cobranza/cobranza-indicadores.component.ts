import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { PagosDinero, PagosOportuna } from '@data/models';
import { formatPorcentaje, formatSoles } from '../utils/pagos-format.util';

/**
 * Franja de los cuatro indicadores clave. Cada cifra es la que ya calcula el BE (`INV-PG10`): aquí no se suma ni se
 * deriva nada, y un porcentaje `null` se muestra como «—», nunca como 0 ni como 100.
 */
@Component({
	selector: 'app-cobranza-indicadores',
	standalone: true,
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<section class="franja" aria-label="Indicadores clave">
			<article class="indicador">
				<h3 class="indicador__titulo">Saldo vencido</h3>
				<p class="indicador__cifra indicador__cifra--deuda" data-testid="saldo-vencido">{{ soles(dinero().saldoVencido) }}</p>
				<p class="indicador__detalle">
					{{ dinero().saldoVencido > 0 ? 'de cuotas con fecha vencida' : 'Sin deuda vencida a esta fecha.' }}
				</p>
			</article>

			<article class="indicador">
				<h3 class="indicador__titulo">Cobrado de lo vencido</h3>
				<p class="indicador__cifra" data-testid="cobranza-dinero">{{ pct(dinero().porcentaje) }}</p>
				<p class="indicador__detalle">
					{{ soles(dinero().cobradoDeLoExigible) }} de {{ soles(dinero().exigible) }} que ya había que cobrar
				</p>
			</article>

			<article class="indicador">
				<h3 class="indicador__titulo">Alumnos al día</h3>
				<p class="indicador__cifra" data-testid="alumnos-al-dia">{{ pct(porcentajeAlDia()) }}</p>
				<p class="indicador__detalle">{{ alDia() }} de {{ conCargos() }} con cargos</p>
			</article>

			<article class="indicador">
				<h3 class="indicador__titulo">Cuotas pagadas a tiempo</h3>
				<p class="indicador__cifra" data-testid="recaudacion-oportuna">{{ pct(oportuna().porcentaje) }}</p>
				<p class="indicador__detalle">
					{{ oportuna().cuotasOportunas }} de {{ oportuna().cuotasExigibles }} cuotas
				</p>
			</article>
		</section>
	`,
	styleUrl: './cobranza-indicadores.component.scss',
})
export class CobranzaIndicadoresComponent {
	readonly dinero = input.required<PagosDinero>();
	readonly oportuna = input.required<PagosOportuna>();
	readonly porcentajeAlDia = input.required<number | null>();
	readonly alDia = input.required<number>();
	/** `matriculados − sinCargos`, tal como lo entrega el BE (xrepo-123 F4). */
	readonly conCargos = input.required<number>();

	protected readonly pct = formatPorcentaje;
	protected readonly soles = formatSoles;
}
