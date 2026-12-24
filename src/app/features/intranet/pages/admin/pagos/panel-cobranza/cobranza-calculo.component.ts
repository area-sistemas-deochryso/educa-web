import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { PanelCobranza } from '@data/models';
import { formatPorcentaje } from '../utils/pagos-format.util';
import { FRASES_CIFRAS } from './panel-cobranza.logic';

/**
 * Contenido de la ayuda «Cómo se calcula» (INV-PG10 foto histórica, INV-PG14 sin dato). Lo hospeda el popover del
 * encabezado del panel: reúne las frases largas de cada cifra y las dos que no tienen tarjeta propia («Pagaron (al día)»
 * e índice de morosidad); los números no cambian, solo dónde se muestran.
 */
@Component({
	selector: 'app-cobranza-calculo',
	standalone: true,
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<section class="calc" aria-labelledby="h-calculo">
			<h2 id="h-calculo" class="calc__titulo">¿Cómo se calcula?</h2>
			<ul data-testid="calculo-cuerpo">
				<li>Es una foto histórica a la fecha del corte elegido, no el estado de hoy.</li>
				<li>
					El recargo de un corte pasado se recalcula a la fecha del corte (no se lee el valor congelado): anular un pago
					posterior no cambia un corte ya presentado.
				</li>
				<li>{{ frases.total }}</li>
				<li>{{ frases.parcial }}</li>
				<li>{{ frases.sinConfirmar }}</li>
				<li>{{ frases.sinCargos }}</li>
				<li>La asistencia se mide solo desde 2.º de Primaria.</li>
				<li>
					Índice de morosidad = saldo vencido / exigible; «Cobrado de lo vencido» es su complemento.
					@if (panel(); as p) {
						<strong data-testid="indice-morosidad">Hoy: {{ pct(p.dinero.indiceMorosidad) }}.</strong>
					}
				</li>
				@if (panel(); as p) {
					<li>
						«Pagaron (al día)» = alumnos al día / matriculados con cargos.
						<strong data-testid="pagaron-al-dia">
							Hoy: {{ pct(p.porcentajeAlDia) }} ({{ p.conteos.alDia }} de {{ p.matriculados - p.conteos.sinCargos }}).
						</strong>
					</li>
				}
			</ul>
		</section>
	`,
	styleUrl: './cobranza-calculo.component.scss',
})
export class CobranzaCalculoComponent {
	readonly panel = input<PanelCobranza | null>(null);

	protected readonly frases = FRASES_CIFRAS;
	protected readonly pct = formatPorcentaje;
}
