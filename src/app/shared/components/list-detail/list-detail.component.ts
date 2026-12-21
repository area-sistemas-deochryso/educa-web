// #region Imports
import { ChangeDetectionStrategy, Component, ElementRef, effect, input, output, viewChild } from '@angular/core';
// #endregion

const NARROW_QUERY = '(max-width: 900px)';

/**
 * Lista + detalle lateral. En escritorio van en dos columnas; en pantallas angostas el detalle abierto
 * reemplaza a la lista y se vuelve con su botón. Quien la usa decide la selección.
 *
 * ```html
 * <app-list-detail [open]="!!selected()" detailLabel="Detalle del correo" (closed)="selected.set(null)">
 *   <div list>…filas con (click)="selected.set(row)"…</div>
 *   <div detail>@if (selected(); as row) { … }</div>
 * </app-list-detail>
 * ```
 * Los elementos `[list]` y `[detail]` son hijos directos: el `@if` va dentro de ellos, no alrededor.
 */
@Component({
	selector: 'app-list-detail',
	standalone: true,
	templateUrl: './list-detail.component.html',
	styleUrl: './list-detail.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListDetailComponent {
	readonly open = input(false);
	/** Nombre accesible de la región de detalle. */
	readonly detailLabel = input('Detalle');
	/** Texto de la columna de detalle cuando no hay selección (solo escritorio). */
	readonly emptyText = input('Selecciona un elemento para ver el detalle.');
	readonly closed = output<void>();

	private readonly detailRef = viewChild<ElementRef<HTMLElement>>('detailRegion');

	constructor() {
		// En angosto la lista se oculta: el foco pasa al detalle. En escritorio no se le quita a la lista.
		effect(() => {
			const region = this.detailRef()?.nativeElement;
			if (!this.open() || !region || !window.matchMedia?.(NARROW_QUERY).matches) return;
			queueMicrotask(() => region.focus());
		});
	}

	close(): void {
		if (this.open()) this.closed.emit();
	}
}
