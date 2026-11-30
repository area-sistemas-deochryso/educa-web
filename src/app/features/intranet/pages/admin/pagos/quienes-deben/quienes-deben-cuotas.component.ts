// #region Imports
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { QuienDebeCuota } from '@data/models';
import { injectIsMobile } from '@shared/components';
import { etiquetaConcepto } from '@shared/utils';
import { formatFechaConDia, formatSoles } from '../utils/pagos-format.util';
import { resumenCuotas } from './quienes-deben-cuotas.logic';
// #endregion

/** Mismo corte móvil que el resto de «Pagos»: bajo él el detalle pasa de tabla a lista (A3-P03). */
const CORTE_MOVIL = '(max-width: 640px)';

/**
 * Detalle de cuotas vencidas de un alumno (fila expandida o tarjeta). Presentacional.
 * El saldo de cada cuota **ya incluye** el recargo (8 × S/ 325 = la deuda vencida): se dice en los encabezados (A3-P09).
 */
@Component({
	selector: 'app-quienes-deben-cuotas',
	standalone: true,
	template: `
		<p class="titulo" data-testid="titulo-cuotas">{{ resumen().titulo }}</p>

		@if (esMovil()) {
			<ul class="lista" aria-label="Cuotas vencidas del alumno">
				@for (c of cuotas(); track c.cargoId) {
					<li class="item">
						<span class="item__cuota">
							{{ c.cuota ?? '—' }}@if (!resumen().conceptoUnico) {
								· {{ nombreConcepto(c.concepto) }}
							}
						</span>
						<span class="item__saldo">{{ soles(c.saldo) }}</span>
						<span class="item__nota">Vence {{ fecha(c.vencimiento) }} · {{ c.diasAtraso }} días de atraso</span>
						<span class="item__nota">
							@if (c.recargo > 0) {
								Incluye recargo de {{ soles(c.recargo) }}
							} @else {
								Sin recargo
							}
						</span>
					</li>
				}
			</ul>
		} @else {
			<table class="cuotas" aria-label="Cuotas vencidas del alumno">
				<thead>
					<tr>
						@if (!resumen().conceptoUnico) {
							<th scope="col">Concepto</th>
						}
						<th scope="col">Cuota</th>
						<th scope="col">Vencimiento</th>
						<th scope="col" class="num">Días de atraso</th>
						<th scope="col" class="num">Saldo (con recargo)</th>
						<th scope="col" class="num">Recargo incluido</th>
					</tr>
				</thead>
				<tbody>
					@for (c of cuotas(); track c.cargoId) {
						<tr>
							@if (!resumen().conceptoUnico) {
								<td>{{ nombreConcepto(c.concepto) }}</td>
							}
							<td>{{ c.cuota ?? '—' }}</td>
							<td>{{ fecha(c.vencimiento) }}</td>
							<td class="num">{{ c.diasAtraso }}</td>
							<td class="num">{{ soles(c.saldo) }}</td>
							<td class="num">{{ soles(c.recargo) }}</td>
						</tr>
					}
				</tbody>
			</table>
		}
	`,
	styles: `
		.titulo {
			margin: 0 0 0.25rem;
			padding: 0 0.75rem;
			font-weight: 600;
			font-size: 0.875rem;
		}
		.cuotas {
			width: 100%;
			border-collapse: collapse;
			font-size: 0.875rem;
		}
		th,
		td {
			padding: 0.375rem 0.75rem;
			text-align: left;
		}
		th {
			color: var(--text-color-secondary);
			font-weight: 600;
		}
		.num {
			text-align: right;
			font-variant-numeric: tabular-nums;
		}
		.lista {
			display: grid;
			gap: 0.5rem;
			margin: 0;
			padding: 0;
			list-style: none;
		}
		.item {
			display: grid;
			grid-template-columns: 1fr auto;
			gap: 0.125rem 0.75rem;
			padding: 0.5rem 0;
			border-top: 1px dashed var(--surface-300);
			font-size: 0.875rem;
		}
		.item__cuota {
			font-weight: 600;
		}
		.item__saldo {
			font-weight: 700;
			font-variant-numeric: tabular-nums;
		}
		.item__nota {
			grid-column: 1 / -1;
			font-size: 0.8125rem;
			color: var(--text-color-secondary);
		}
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuienesDebenCuotasComponent {
	readonly cuotas = input.required<QuienDebeCuota[]>();

	protected readonly resumen = computed(() => resumenCuotas(this.cuotas()));
	protected readonly esMovil = injectIsMobile(CORTE_MOVIL);

	protected readonly fecha = formatFechaConDia;
	protected readonly soles = formatSoles;
	protected readonly nombreConcepto = etiquetaConcepto;
}
