import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { MesesPagados, MesesPagadosFila } from '@data/models';
import { RecordCardComponent, type RecordCardField, RecordCardListComponent } from '@shared/components';
import { MesesPagadosCeldaComponent } from './meses-pagados-celda.component';
import {
	type CeldaNombrada,
	celdasDeFila,
	esCeldaRelevante,
	puedeCobrar,
	resumenMeses,
	textoCelda,
} from './meses-pagados.logic';

/**
 * «Meses pagados» en pantallas angostas (A4-P02): cada alumno es una tarjeta con su total y solo las cuotas con cargo
 * (lo que importa para cobrar). «Ver los N meses» despliega la fila completa con las mismas celdas de la matriz.
 * Reutiliza `app-record-card` (patrón de F7). Mismos enlaces que la tabla: estado de cuenta y «Registrar pago».
 */
@Component({
	selector: 'app-meses-pagados-tarjetas',
	standalone: true,
	imports: [RecordCardComponent, RecordCardListComponent, MesesPagadosCeldaComponent, RouterLink],
	templateUrl: './meses-pagados-tarjetas.component.html',
	styleUrl: './meses-pagados-tarjetas.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MesesPagadosTarjetasComponent {
	readonly data = input.required<MesesPagados>();

	/** Alumnos con la fila completa desplegada. */
	protected readonly abiertas = signal<ReadonlySet<number>>(new Set());

	protected resumen(fila: MesesPagadosFila): string {
		return resumenMeses(fila.mesesPagados, this.data().pensiones.length);
	}

	protected celdas(fila: MesesPagadosFila): CeldaNombrada[] {
		return celdasDeFila(fila, this.data().pensiones);
	}

	/** Solo las cuotas con cargo, como «Marzo / Pendiente · S/ 320.00». */
	protected campos(fila: MesesPagadosFila): RecordCardField[] {
		return this.celdas(fila)
			.filter(({ celda }) => esCeldaRelevante(celda))
			.map(({ columna, celda }) => ({ label: columna, value: textoCelda(celda) }));
	}

	protected hayOcultas(fila: MesesPagadosFila): boolean {
		return this.celdas(fila).some(({ celda }) => !esCeldaRelevante(celda));
	}

	protected cobrable(fila: MesesPagadosFila): boolean {
		return puedeCobrar(fila, this.data().pensiones);
	}

	protected abierta(fila: MesesPagadosFila): boolean {
		return this.abiertas().has(fila.estudianteId);
	}

	protected alternar(fila: MesesPagadosFila): void {
		this.abiertas.update((set) => {
			const siguiente = new Set(set);
			if (!siguiente.delete(fila.estudianteId)) siguiente.add(fila.estudianteId);
			return siguiente;
		});
	}
}
