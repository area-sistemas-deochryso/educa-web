import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { MesesPagados, MesesPagadosFila } from '@data/models';
import { MesesPagadosCeldaComponent } from './meses-pagados-celda.component';
import { puedeCobrar, resumenMeses } from './meses-pagados.logic';

/**
 * Matriz alumno × cuota. Las pensiones van primero; matrícula, inscripción y útiles son un grupo aparte e informativo
 * (INV-PG19) que no entra en «Meses pagados». «Alumno» y «Meses pagados» quedan fijos a la izquierda (A4-P01): el total
 * se lee junto al nombre sin desplazar. El encabezado y el pie quedan fijos al desplazar en vertical (A4-P05).
 * Las celdas de pensión se leen por posición: el BE las manda en el mismo orden que `pensiones`.
 */
@Component({
	selector: 'app-meses-pagados-tabla',
	standalone: true,
	imports: [MesesPagadosCeldaComponent, RouterLink],
	templateUrl: './meses-pagados-tabla.component.html',
	styleUrl: './meses-pagados-tabla.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MesesPagadosTablaComponent {
	readonly data = input.required<MesesPagados>();

	protected cobrable(fila: MesesPagadosFila): boolean {
		return puedeCobrar(fila, this.data().pensiones);
	}

	/** «0 de 5»: cuántos alumnos pagaron esa cuota sobre los del salón (A4-P10). */
	protected pie(pagadas: number): string {
		return resumenMeses(pagadas, this.data().totales.alumnos);
	}
}
