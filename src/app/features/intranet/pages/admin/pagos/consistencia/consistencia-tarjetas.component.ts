// #region Imports
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { CargoSinMatriculaFila, MatriculadoSinCargoFila } from '@data/models';
import { RecordCardComponent, type RecordCardField, RecordCardListComponent } from '@shared/components';
import { etiquetaConcepto } from '@shared/utils';
import { formatSoles } from '../utils/pagos-format.util';
// #endregion

/**
 * Las dos listas de consistencia en pantallas angostas (A5b-P01): cada alumno es una tarjeta con su salón (o sus
 * cargos) y el botón «Estado de cuenta» a 44 px, en vez de una tabla que obliga a desplazar de lado. Presentacional.
 * Sin control de orden: el servidor no ordena por columna (mismo criterio que «Sin dato» y «¿Quiénes deben?»).
 */
@Component({
	selector: 'app-consistencia-tarjetas',
	standalone: true,
	imports: [RouterLink, RecordCardComponent, RecordCardListComponent],
	templateUrl: './consistencia-tarjetas.component.html',
	styleUrl: './consistencia-tarjetas.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConsistenciaTarjetasComponent {
	/** Una de las dos; la que no corresponde a la vista llega vacía. */
	readonly filasSinCargo = input<MatriculadoSinCargoFila[]>([]);
	readonly filasSinMatricula = input<CargoSinMatriculaFila[]>([]);
	readonly vista = input.required<'sin-cargo' | 'sin-matricula'>();

	protected readonly nombreConcepto = etiquetaConcepto;
	protected readonly soles = formatSoles;

	protected camposSinCargo(fila: MatriculadoSinCargoFila): RecordCardField[] {
		return [{ label: 'Salón', value: fila.salon }];
	}

	protected camposSinMatricula(fila: CargoSinMatriculaFila): RecordCardField[] {
		return [{ label: 'Cargos', value: String(fila.cargos) }];
	}
}
