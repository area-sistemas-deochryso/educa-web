import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';

import type { PanelCobranza } from '@data/models';
import { formatPorcentaje } from '../utils/pagos-format.util';
import { FRASES_CIFRAS } from './panel-cobranza.logic';

/**
 * Ayuda «Cómo se calcula» (INV-PG10 foto histórica, INV-PG14 sin dato): plegada por defecto en escritorio y móvil, se
 * abre a un clic. Reúne las frases largas de cada cifra y las dos cifras que salieron de la vista principal («Pagaron
 * (al día)» e índice de morosidad); los números no cambian, solo dónde se muestran.
 */
@Component({
	selector: 'app-cobranza-calculo',
	standalone: true,
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<section class="calc" aria-label="Ayuda: cómo se calcula">
			<button
				type="button"
				class="calc__toggle"
				data-testid="calculo-toggle"
				aria-controls="calculo-cuerpo"
				[attr.aria-expanded]="abierto()"
				(click)="abierto.set(!abierto())"
			>
				<i class="pi" [class.pi-chevron-right]="!abierto()" [class.pi-chevron-down]="abierto()" aria-hidden="true"></i>
				Cómo se calcula
			</button>

			<div id="calculo-cuerpo" class="calc__cuerpo" data-testid="calculo-cuerpo" [hidden]="!abierto()">
				<ul>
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
						Índice de morosidad = saldo vencido / exigible; la cobranza por dinero es su complemento.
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
			</div>
		</section>
	`,
	styleUrl: './cobranza-calculo.component.scss',
})
export class CobranzaCalculoComponent {
	readonly panel = input<PanelCobranza | null>(null);

	protected readonly abierto = signal(false);
	protected readonly frases = FRASES_CIFRAS;
	protected readonly pct = formatPorcentaje;
}
