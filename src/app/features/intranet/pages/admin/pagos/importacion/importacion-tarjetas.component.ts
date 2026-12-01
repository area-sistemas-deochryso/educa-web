// #region Imports
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { EduTag } from '@edu-ui';
import { RecordCardComponent, type RecordCardField, RecordCardListComponent } from '@shared/components';
import { etiquetaConcepto } from '@shared/utils';
import { ImportacionAccionesFilaComponent } from './importacion-acciones-fila.component';
import { type FilaVista, SEVERIDAD_ESTADO, admiteAcciones, etiquetaEstado } from './importacion.logic';
// #endregion

/**
 * La vista previa en pantallas angostas (C2-P01): cada fila del archivo es una tarjeta con su estado, su detalle y sus
 * acciones a la vista, en vez de una tabla de la que solo se ven las primeras columnas. Presentacional.
 */
@Component({
	selector: 'app-importacion-tarjetas',
	standalone: true,
	imports: [EduTag, RecordCardComponent, RecordCardListComponent, ImportacionAccionesFilaComponent],
	template: `
		<app-record-card-list aria-label="Estado de cada fila del archivo">
			@for (fila of filas(); track fila.numero) {
				<app-record-card [title]="fila.alumnoResuelto ?? fila.alumno" [fields]="campos(fila)">
					<edu-tag badge [value]="etiqueta(fila.estado)" [severity]="severidad[fila.estado]" />

					@if (fila.mensaje || fila.alumnoResuelto) {
						<div detail>
							@if (fila.mensaje) {
								<div>{{ fila.mensaje }}</div>
							}
							@if (fila.alumnoResuelto) {
								<div>En el archivo: {{ fila.alumno }}</div>
							}
						</div>
					}

					@if (conAcciones(fila)) {
						<app-importacion-acciones-fila
							actions
							[fila]="fila"
							[ocupado]="ocupado()"
							(resolver)="resolver.emit({ numero: fila.numero, estudianteId: $event })"
							(descartar)="descartar.emit(fila.numero)"
							(restaurar)="restaurar.emit(fila.numero)"
						/>
					}
				</app-record-card>
			}
		</app-record-card-list>
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImportacionTarjetasComponent {
	readonly filas = input.required<FilaVista[]>();
	readonly ocupado = input(false);

	readonly resolver = output<{ numero: number; estudianteId: number }>();
	readonly descartar = output<number>();
	readonly restaurar = output<number>();

	protected readonly etiqueta = etiquetaEstado;
	protected readonly severidad = SEVERIDAD_ESTADO;
	protected readonly conAcciones = admiteAcciones;

	protected campos(fila: FilaVista): RecordCardField[] {
		const concepto = etiquetaConcepto(fila.concepto);
		return [
			{ label: 'Fila', value: String(fila.numero) },
			{ label: 'Tipo', value: fila.tipo },
			{ label: 'Concepto', value: fila.cuota ? `${concepto} · cuota ${fila.cuota}` : concepto },
		];
	}
}
