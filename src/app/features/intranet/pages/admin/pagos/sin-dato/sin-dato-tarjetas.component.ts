// #region Imports
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { SinDatoFila } from '@data/models';
import { EduButton } from '@edu-ui';
import { RecordCardComponent, type RecordCardField, RecordCardListComponent } from '@shared/components';
import { formatSoles } from '../utils/pagos-format.util';
import { SinDatoDetalleComponent } from './sin-dato-detalle.component';
import { resumirDetalle } from './sin-dato.logic';
// #endregion

/**
 * «Sin dato» en pantallas angostas (A5a-P01): cada alumno es una tarjeta con su salón, sus cargos resumidos y el botón
 * «Estado de cuenta» a 44 px, en vez de una tabla que se ve al 35 %. Presentacional.
 *
 * Sin control de orden: el servidor no ordena por columna (mismo criterio que las tarjetas de «Estado de cuenta»,
 * «Meses pagados» y «¿Quiénes deben?»).
 */
@Component({
	selector: 'app-sin-dato-tarjetas',
	standalone: true,
	imports: [EduButton, RouterLink, RecordCardComponent, RecordCardListComponent, SinDatoDetalleComponent],
	templateUrl: './sin-dato-tarjetas.component.html',
	styleUrl: './sin-dato-tarjetas.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SinDatoTarjetasComponent {
	readonly filas = input.required<SinDatoFila[]>();
	readonly confirmar = output<SinDatoFila>();

	protected totalBase(fila: SinDatoFila): string {
		return formatSoles(resumirDetalle(fila.detalle).totalBase);
	}

	protected campos(fila: SinDatoFila): RecordCardField[] {
		// Sin DNI no se agrega el campo (ni guion ni «sin DNI»).
		const dni: RecordCardField[] = fila.dni ? [{ label: 'DNI', value: fila.dni }] : [];
		return [
			...dni,
			{ label: 'Salón', value: fila.salon },
			{ label: 'Cargos sin dato', value: String(fila.cargos) },
		];
	}
}
