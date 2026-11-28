// #region Imports
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, type TemplateRef, computed, input, signal } from '@angular/core';

import { EduTag } from '@edu-ui';
import { RecordCardComponent, type RecordCardField, RecordCardListComponent, injectIsMobile } from '@shared/components';
import { type EtiquetaView, type Orden, ordenar, siguienteOrden } from './estado-cuenta.logic';
// #endregion

export interface ColumnaTabla<T> {
	key: string;
	label: string;
	numeric?: boolean;
	/** Texto de la celda. */
	texto: (fila: T) => string;
	/** Valor para ordenar; si falta se usa el texto. */
	valor?: (fila: T) => string | number | null;
	/** Si está, la celda se pinta como insignia de estado en vez de texto plano (el texto sigue siendo `texto`). */
	etiqueta?: (fila: T) => EtiquetaView;
	/** La celda no parte su texto en dos líneas (fechas). */
	sinSalto?: boolean;
	/** En tarjetas la columna no se repite como dato (ya es el título de la tarjeta). */
	soloTabla?: boolean;
	/** En tarjetas el dato se resalta (la cifra que decide, p. ej. el saldo). */
	destacada?: boolean;
}

/** Ancho máximo (px) en que la tabla pasa a tarjetas; el mismo corte móvil que el resto de «Pagos» (A1-P07). */
const CORTE_TARJETAS = '(max-width: 640px)';

interface TarjetaView<T> {
	fila: T;
	titulo: string;
	campos: RecordCardField[];
	etiqueta: EtiquetaView | null;
	detalle: string;
}

/**
 * Tabla presentacional con orden por columna en cliente (los arreglos de la cuenta son chicos y llegan completos).
 * Una fila anulada se marca aparte y muestra su detalle debajo; no se oculta.
 *
 * En pantallas angostas, si se da `tituloTarjeta`, cada fila pasa a `app-record-card` (A2-P02): la misma definición
 * de columnas alimenta tabla y tarjetas — la columna con `etiqueta` es la insignia, las demás son datos y la plantilla
 * `acciones` queda debajo. Sin `tituloTarjeta` la tabla se mantiene en todos los anchos.
 */
@Component({
	selector: 'app-estado-cuenta-tabla',
	standalone: true,
	imports: [NgTemplateOutlet, EduTag, RecordCardComponent, RecordCardListComponent],
	templateUrl: './estado-cuenta-tabla.component.html',
	styleUrl: './estado-cuenta-tabla.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EstadoCuentaTablaComponent<T> {
	readonly caption = input.required<string>();
	readonly columnas = input.required<ColumnaTabla<T>[]>();
	readonly filas = input.required<readonly T[]>();
	readonly vacio = input('Sin registros.');
	/** Fila marcada como anulada o sin efecto. */
	readonly anulada = input<(fila: T) => boolean>(() => false);
	/** Texto bajo la fila (motivo de anulación). Vacío = nada. */
	readonly detalle = input<(fila: T) => string>(() => '');
	/** Plantilla de la columna «Acciones» (botones por fila). Sin ella no hay columna. */
	readonly acciones = input<TemplateRef<{ $implicit: T }> | null>(null);
	/** Título de la tarjeta de una fila; sin él, la tabla no se convierte en tarjetas. */
	readonly tituloTarjeta = input<((fila: T) => string) | null>(null);
	protected readonly totalColumnas = computed(() => this.columnas().length + (this.acciones() ? 1 : 0));

	private readonly esAngosto = injectIsMobile(CORTE_TARJETAS);
	protected readonly comoTarjetas = computed(() => this.esAngosto() && this.tituloTarjeta() !== null);

	protected readonly orden = signal<Orden>(null);

	protected readonly ordenadas = computed(() => {
		const cols = this.columnas();
		return ordenar(this.filas(), this.orden(), (fila, key) => {
			const col = cols.find((c) => c.key === key);
			if (!col) return null;
			return col.valor ? col.valor(fila) : col.texto(fila);
		});
	});

	protected readonly tarjetas = computed<TarjetaView<T>[]>(() => {
		const titulo = this.tituloTarjeta();
		if (!titulo) return [];
		const cols = this.columnas();
		const datos = cols.filter((c) => !c.soloTabla && !c.etiqueta);
		const insignia = cols.find((c) => c.etiqueta)?.etiqueta;
		const detalle = this.detalle();
		return this.ordenadas().map((fila) => ({
			fila,
			titulo: titulo(fila),
			campos: datos.map((c) => ({ label: c.label, value: c.texto(fila), emphasis: c.destacada })),
			etiqueta: insignia ? insignia(fila) : null,
			detalle: detalle(fila),
		}));
	});

	protected alternar(key: string): void {
		this.orden.update((actual) => siguienteOrden(actual, key));
	}

	protected ariaSort(key: string): 'ascending' | 'descending' | 'none' {
		const o = this.orden();
		if (o?.key !== key) return 'none';
		return o.descendente ? 'descending' : 'ascending';
	}

	protected sortIcon(key: string): string {
		const o = this.orden();
		if (o?.key !== key) return 'pi pi-sort-alt';
		return o.descendente ? 'pi pi-sort-amount-down' : 'pi pi-sort-amount-up-alt';
	}
}
