// #region Imports
import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import type { QuienDebeFila } from '@data/models';
import { EduTag } from '@edu-ui';
import { RecordCardComponent, type RecordCardField, RecordCardListComponent } from '@shared/components';
import { formatFechaConDia, formatSoles } from '../utils/pagos-format.util';
import { QuienesDebenCuotasComponent } from './quienes-deben-cuotas.component';
import { CATEGORIAS, type CategoriaView, puedeCobrarMatricula } from './quienes-deben.view';
// #endregion

/**
 * «¿Quiénes deben?» en pantallas angostas (A3-P03): cada deudor es una tarjeta con su deuda y sus acciones a 44 px,
 * en vez de una tabla que se ve al 23 %. El detalle de cuotas se abre dentro de la propia tarjeta. Presentacional.
 *
 * Sin control de orden: el servidor ordena por mayor deuda, que es lo que busca quien cobra (decisión de F9, mismo
 * criterio que las tarjetas de «Estado de cuenta» y «Meses pagados»).
 */
@Component({
	selector: 'app-quienes-deben-tarjetas',
	standalone: true,
	imports: [EduTag, RouterLink, RecordCardComponent, RecordCardListComponent, QuienesDebenCuotasComponent],
	templateUrl: './quienes-deben-tarjetas.component.html',
	styleUrl: './quienes-deben-tarjetas.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuienesDebenTarjetasComponent {
	readonly filas = input.required<QuienDebeFila[]>();

	protected readonly abiertas = signal<ReadonlySet<number>>(new Set());

	protected readonly puedeCobrarMatricula = puedeCobrarMatricula;

	protected categoria(fila: QuienDebeFila): CategoriaView {
		return CATEGORIAS[fila.categoria];
	}

	protected campos(fila: QuienDebeFila): RecordCardField[] {
		const pago = fila.ultimoPago;
		return [
			{ label: 'Salón', value: fila.salon },
			{ label: 'Último pago', value: pago ? `${formatFechaConDia(pago.fecha)} · ${formatSoles(pago.monto)}` : 'Sin pagos' },
			{ label: 'Cuotas vencidas', value: String(fila.cuotasVencidas) },
			{ label: 'Atraso máximo', value: `${fila.diasAtrasoMaximo} días` },
			{ label: 'Deuda vencida', value: formatSoles(fila.deudaVencida), emphasis: true },
		];
	}

	protected abierta(fila: QuienDebeFila): boolean {
		return this.abiertas().has(fila.estudianteId);
	}

	protected alternar(fila: QuienDebeFila): void {
		this.abiertas.update((set) => {
			const next = new Set(set);
			if (!next.delete(fila.estudianteId)) next.add(fila.estudianteId);
			return next;
		});
	}
}
