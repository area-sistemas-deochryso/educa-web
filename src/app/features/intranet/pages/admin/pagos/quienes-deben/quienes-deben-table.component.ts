// #region Imports
import { ChangeDetectionStrategy, Component, input, linkedSignal, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import { getPersonInitials } from '@core/helpers';
import type { PagosCategoria, QuienDebeFila, QuienesDebenOrden } from '@data/models';
import { EduAvatar, EduPaginator, EduTag } from '@edu-ui';
import type { EduPaginatorPageEvent } from '@edu-ui';
import { injectIsMobile } from '@shared/components';
import { formatFechaConDia, formatSoles } from '../utils/pagos-format.util';
import { QuienesDebenCuotasComponent } from './quienes-deben-cuotas.component';
import { QuienesDebenTarjetasComponent } from './quienes-deben-tarjetas.component';
import { CATEGORIAS, type CategoriaView, puedeCobrarMatricula } from './quienes-deben.view';
// #endregion

/** Mismo corte móvil que el resto de «Pagos» (A1-P07): bajo él cada deudor es una tarjeta (A3-P03). */
const CORTE_TARJETAS = '(max-width: 640px)';

interface SortableColumn {
	key: QuienesDebenOrden;
	label: string;
	numeric?: boolean;
}

/**
 * Tabla presentacional con orden y paginación del servidor. La fila cerrada lleva solo lo esencial y la acción
 * principal («Registrar pago»); al abrirla (flecha en la celda del alumno) aparecen el último pago, las acciones
 * secundarias y las cuotas (F12-bis F1). «Acciones» queda a la vista (columna fija si el ancho no alcanza).
 * Bajo 640 px son tarjetas, que no cambian.
 */
@Component({
	selector: 'app-quienes-deben-table',
	standalone: true,
	imports: [EduAvatar, EduTag, EduPaginator, QuienesDebenCuotasComponent, QuienesDebenTarjetasComponent, RouterLink],
	templateUrl: './quienes-deben-table.component.html',
	styleUrl: './quienes-deben-table.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuienesDebenTableComponent {
	readonly filas = input.required<QuienDebeFila[]>();
	readonly total = input(0);
	readonly first = input(0);
	readonly pageSize = input(20);
	readonly orden = input<QuienesDebenOrden | null>(null);
	readonly descendente = input(false);

	readonly sort = output<QuienesDebenOrden>();
	readonly pageChange = output<{ page: number; pageSize: number }>();

	protected readonly esMovil = injectIsMobile(CORTE_TARJETAS);
	/** Ids abiertos. Se podan al cambiar de página o de filtro (no quedan abiertas filas que ya no se ven); ordenar las conserva. */
	protected readonly expanded = linkedSignal<QuienDebeFila[], ReadonlySet<number>>({
		source: this.filas,
		computation: (filas, previous) => {
			if (!previous || previous.value.size === 0) return new Set<number>();
			const visibles = new Set(filas.map((f) => f.estudianteId));
			return new Set([...previous.value].filter((id) => visibles.has(id)));
		},
	});

	protected readonly columns: SortableColumn[] = [
		{ key: 'estudiante', label: 'Alumno' },
		{ key: 'salon', label: 'Salón' },
		{ key: 'categoria', label: 'Categoría' },
		{ key: 'cuotas', label: 'Cuotas vencidas', numeric: true },
		{ key: 'atraso', label: 'Días de atraso', numeric: true },
		{ key: 'deuda', label: 'Deuda vencida', numeric: true },
	];

	/** Las seis columnas ordenables más «Acciones». */
	protected readonly totalColumnas = this.columns.length + 1;

	protected readonly soles = formatSoles;
	protected readonly fecha = formatFechaConDia;
	protected readonly iniciales = getPersonInitials;
	protected readonly puedeCobrarMatricula = puedeCobrarMatricula;

	protected categoria(c: PagosCategoria): CategoriaView {
		return CATEGORIAS[c];
	}

	protected ariaSort(key: QuienesDebenOrden): 'ascending' | 'descending' | 'none' {
		if (this.orden() !== key) return 'none';
		return this.descendente() ? 'descending' : 'ascending';
	}

	protected sortIcon(key: QuienesDebenOrden): string {
		if (this.orden() !== key) return 'pi pi-sort-alt';
		return this.descendente() ? 'pi pi-sort-amount-down' : 'pi pi-sort-amount-up-alt';
	}

	protected toggle(id: number): void {
		this.expanded.update((set) => {
			const next = new Set(set);
			if (!next.delete(id)) next.add(id);
			return next;
		});
	}

	protected onPage(event: EduPaginatorPageEvent): void {
		this.pageChange.emit({ page: Math.floor(event.first / event.rows) + 1, pageSize: event.rows });
	}
}
