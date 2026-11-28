// #region Imports
import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';

import type { RepartoAplicacion } from '@data/models';
import { etiquetaConcepto, importeEditable } from '@shared/utils';
import { formatFechaConDia } from '../../utils/pagos-format.util';
import type { AllocationEdit, AllocationField } from '../allocation.logic';
// #endregion

/**
 * Tabla del reparto del pago entre los cargos: alumno, concepto y vencimiento en una sola columna «Cargo», con la base
 * y el recargo editables. A 640 px o menos cada cargo pasa a tarjeta, sin desplazamiento horizontal. Solo muestra y
 * avisa de cada cambio: el reparto lo guarda `RegistrarPagoFacade`.
 */
@Component({
	selector: 'app-allocation-table',
	standalone: true,
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<div class="tabla-wrap">
			<table class="tabla tabla--reparto">
				<caption>
					Reparto del pago entre los cargos de los alumnos
				</caption>
				<thead>
					<tr>
						<th scope="col">Cargo</th>
						<th scope="col" class="num">Base (S/)</th>
						<th scope="col" class="num">Recargo (S/)</th>
					</tr>
				</thead>
				<tbody>
					@for (a of applications(); track a.cargoId; let i = $index) {
						<tr>
							<td class="cargo">
								<strong class="cargo__alumno">{{ a.estudiante }}</strong>
								<span class="cargo__concepto">{{ concept(a.concepto) }}{{ a.cuota ? ' · cuota ' + a.cuota : '' }}</span>
								@if (a.vencimiento) {
									<span class="cargo__vence">Vence {{ dateWithDay(a.vencimiento) }}</span>
								}
							</td>
							<td class="num" data-label="Base (S/)">
								<input
									type="number"
									min="0"
									step="0.01"
									class="importe"
									[attr.aria-label]="'Base de ' + concept(a.concepto) + ' de ' + a.estudiante"
									[value]="editing() === i + 'montoBase' ? a.montoBase : amount(a.montoBase)"
									[disabled]="disabled()"
									(focus)="editing.set(i + 'montoBase')"
									(input)="change(i, 'montoBase', $event)"
									(blur)="leave($event)"
								/>
							</td>
							<td class="num" data-label="Recargo (S/)">
								<input
									type="number"
									min="0"
									step="0.01"
									class="importe"
									[attr.aria-label]="'Recargo de ' + concept(a.concepto) + ' de ' + a.estudiante"
									[value]="editing() === i + 'montoRecargo' ? a.montoRecargo : amount(a.montoRecargo)"
									[disabled]="disabled()"
									(focus)="editing.set(i + 'montoRecargo')"
									(input)="change(i, 'montoRecargo', $event)"
									(blur)="leave($event)"
								/>
							</td>
						</tr>
					}
				</tbody>
			</table>
		</div>
	`,
	styleUrl: './allocation-table.component.scss',
})
export class AllocationTableComponent {
	readonly applications = input.required<readonly RepartoAplicacion[]>();
	/** Mientras se guarda el pago los importes no se editan. */
	readonly disabled = input(false);
	/** Un importe cambió; lo que no es un número llega como 0. */
	readonly edit = output<AllocationEdit>();

	/** Importe que se está tipeando (`<fila><campo>`): ahí se muestra el número crudo para no pisar lo escrito. */
	protected readonly editing = signal<string | null>(null);
	protected readonly amount = importeEditable;
	protected readonly concept = etiquetaConcepto;
	protected readonly dateWithDay = formatFechaConDia;

	/** Al salir del campo el importe vuelve a mostrarse con dos decimales («100» → «100.00»); el valor ya se avisó. */
	protected leave(event: Event): void {
		this.editing.set(null);
		const field = event.target as HTMLInputElement;
		const value = field.valueAsNumber;
		if (Number.isFinite(value)) field.value = importeEditable(value);
	}

	protected change(index: number, field: AllocationField, event: Event): void {
		const value = Number((event.target as HTMLInputElement).value);
		this.edit.emit({ index, field, value: Number.isFinite(value) ? value : 0 });
	}
}
