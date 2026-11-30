import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';

import { injectIsMobile } from '@shared/components';

/** Mismo corte móvil que el resto de «Pagos» (A1-P07). */
const CORTE_MOVIL = '(max-width: 640px)';

/**
 * Bloque «Cómo se calcula» (INV-PG10 foto histórica, INV-PG14 sin dato). En escritorio siempre visible; en móvil va
 * plegado (A3-P05) para que la lista accionable no quede tres pantallas más abajo. El contenido no cambia.
 */
@Component({
	selector: 'app-cobranza-calculo',
	standalone: true,
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<ng-template #puntos>
			<ul>
				<li>Es una foto histórica a la fecha del corte elegido, no el estado de hoy.</li>
				<li>
					El recargo de un corte pasado se recalcula a la fecha del corte (no se lee el valor congelado): anular un pago
					posterior no cambia un corte ya presentado.
				</li>
				<li>La asistencia se mide solo desde 2.º de Primaria.</li>
				<li>Un cargo «sin dato» nunca cuenta como deuda.</li>
				<li>Índice de morosidad = saldo vencido / exigible; la cobranza por dinero es su complemento.</li>
			</ul>
		</ng-template>

		@if (esMovil()) {
			<details class="calc calc--plegable" data-testid="calculo-plegado">
				<summary>Cómo se calcula</summary>
				<ng-container [ngTemplateOutlet]="puntos" />
			</details>
		} @else {
			<section class="calc" aria-labelledby="h-calculo">
				<h3 id="h-calculo">Cómo se calcula</h3>
				<ng-container [ngTemplateOutlet]="puntos" />
			</section>
		}
	`,
	styleUrl: './cobranza-calculo.component.scss',
	imports: [NgTemplateOutlet],
})
export class CobranzaCalculoComponent {
	protected readonly esMovil = injectIsMobile(CORTE_MOVIL);
}
