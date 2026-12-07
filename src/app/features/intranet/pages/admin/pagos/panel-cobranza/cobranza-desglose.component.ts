import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { PagosAsistencia, PagosOportuna, PagosPorNivel } from '@data/models';
import { formatFechaConDia, formatPorcentaje } from '../utils/pagos-format.util';

/**
 * Fila secundaria del panel: «al día» por nivel, recaudación oportuna y asistencia. La antigüedad de la deuda vive en
 * `CobranzaAntiguedadComponent`. La asistencia no es de cobranza y se conserva por decisión del usuario (2026-12-07).
 */
@Component({
	selector: 'app-cobranza-desglose',
	standalone: true,
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<div class="grid">
			<section class="card" aria-labelledby="h-nivel">
				<h3 id="h-nivel">Al día por nivel</h3>
				@for (n of porNivel(); track n.nivel) {
					<div class="bar">
						<div class="bar__head">
							<span>{{ n.nivel }}</span>
							<span>{{ pct(n.porcentaje) }} ({{ n.alDia }} de {{ n.matriculados - n.sinCargos }})</span>
						</div>
						<div
							class="bar__track"
							role="progressbar"
							aria-valuemin="0"
							aria-valuemax="100"
							[attr.aria-valuenow]="n.porcentaje"
							[attr.aria-label]="'Al día en ' + n.nivel + ': ' + pct(n.porcentaje)"
						>
							<div class="bar__fill" [style.width.%]="ancho(n.porcentaje)"></div>
						</div>
						@if (n.sinCargos > 0) {
							<p class="muted">{{ n.sinCargos }} sin cargos, fuera de este porcentaje.</p>
						}
					</div>
				} @empty {
					<p class="muted">Sin niveles para mostrar.</p>
				}
			</section>

			<section class="card" aria-labelledby="h-oportuna">
				<h3 id="h-oportuna">Recaudación oportuna</h3>
				<p class="big">{{ pct(oportuna().porcentaje) }}</p>
				<p class="muted">
					{{ oportuna().cuotasOportunas }} de {{ oportuna().cuotasExigibles }} cuotas exigibles cubiertas antes del
					primer día fuera de fecha.
				</p>
			</section>

			<section class="card" aria-labelledby="h-asistencia" data-testid="asistencia">
				<h3 id="h-asistencia">Asistieron</h3>
				<p class="big">{{ pct(asistencia().porcentaje) }}</p>
				<p class="muted">
					{{ asistencia().asistieron }} de {{ asistencia().universo }} alumnos desde 2.º de Primaria. Del
					{{ fecha(asistencia().desde) }} al {{ fecha(asistencia().hasta) }}. Al inicio del mes puede salir 0 %: aún hay
					pocas marcaciones.
				</p>
			</section>
		</div>
	`,
	styleUrl: './cobranza-desglose.component.scss',
})
export class CobranzaDesgloseComponent {
	readonly porNivel = input.required<PagosPorNivel[]>();
	readonly oportuna = input.required<PagosOportuna>();
	readonly asistencia = input.required<PagosAsistencia>();

	protected readonly pct = formatPorcentaje;
	protected readonly fecha = formatFechaConDia;

	/** Ancho de barra acotado a 0-100; null no dibuja nada. */
	protected ancho(valor: number | null): number {
		return valor === null ? 0 : Math.min(100, Math.max(0, valor));
	}
}
