// #region Imports
import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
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
	/** Nombre completo: es el que anuncia el lector de pantalla. */
	label: string;
	/** Rótulo visible más corto, para que la tabla quepa sin desplazarse de lado (A3-P02). */
	corto?: string;
	numeric?: boolean;
}

/**
 * Tabla presentacional con orden y paginación del servidor, y detalle de cuotas expandible.
 * A 1179 px cabe sin desplazamiento horizontal: la flecha de detalle va dentro de la celda del alumno, los rótulos
 * numéricos son cortos y «Acciones» queda a la vista (columna fija si el ancho no alcanza). Bajo 640 px son tarjetas.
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
	protected readonly expanded = signal<ReadonlySet<number>>(new Set());

	protected readonly columns: SortableColumn[] = [
		{ key: 'estudiante', label: 'Alumno' },
		{ key: 'salon', label: 'Salón' },
		{ key: 'categoria', label: 'Categoría' },
		{ key: 'cuotas', label: 'Cuotas vencidas', corto: 'Cuotas', numeric: true },
		{ key: 'atraso', label: 'Atraso máx. (días)', corto: 'Atraso (d)', numeric: true },
		{ key: 'deuda', label: 'Deuda vencida', corto: 'Deuda', numeric: true },
	];

	/** Las seis columnas ordenables más «Último pago» y «Acciones». */
	protected readonly totalColumnas = this.columns.length + 2;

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
