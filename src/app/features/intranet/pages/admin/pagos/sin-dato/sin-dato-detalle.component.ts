// #region Imports
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { SinDatoCargo } from '@data/models';
import { etiquetaConcepto } from '@shared/utils';
import { formatFechaConDia, formatSoles } from '../utils/pagos-format.util';
import { resumirDetalle } from './sin-dato.logic';
// #endregion

/**
 * Detalle de los cargos «sin dato» de un alumno (tabla y tarjeta móvil): una línea por concepto con su base y el total
 * base del alumno; las líneas una a una (con vencimiento) quedan a un toque (A5a-P09). Presentacional.
 * Solo muestra importes que ya se veían línea por línea: nunca saldo ni recargo (INV-PG17).
 */
@Component({
	selector: 'app-sin-dato-detalle',
	standalone: true,
	templateUrl: './sin-dato-detalle.component.html',
	styleUrl: './sin-dato-detalle.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SinDatoDetalleComponent {
	readonly detalle = input.required<SinDatoCargo[]>();

	protected readonly resumen = computed(() => resumirDetalle(this.detalle()));
	protected readonly soles = formatSoles;
	protected readonly nombreConcepto = etiquetaConcepto;
	protected readonly fecha = formatFechaConDia;
}
