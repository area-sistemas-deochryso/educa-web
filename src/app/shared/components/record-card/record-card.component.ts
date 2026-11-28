// #region Imports
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
// #endregion

/** Un dato de la tarjeta: «etiqueta / valor». `emphasis` lo resalta (la cifra que decide, p. ej. el saldo). */
export interface RecordCardField {
	label: string;
	value: string;
	emphasis?: boolean;
}

/**
 * Contenedor de `app-record-card`: una columna de tarjetas con separación pareja. Marca `role="list"`; cada
 * `app-record-card` hijo marca `role="listitem"`, así que no hace falta `ul`/`li`.
 */
@Component({
	selector: 'app-record-card-list',
	standalone: true,
	changeDetection: ChangeDetectionStrategy.OnPush,
	host: { role: 'list' },
	template: `<ng-content />`,
	styles: `
		:host {
			display: grid;
			gap: 0.75rem;
		}
	`,
})
export class RecordCardListComponent {}

/**
 * Tarjeta compacta de un registro para pantallas angostas (patrón creado en P-F12 F7, A2-P02): reemplaza una fila de
 * tabla cuando no cabe. Todo se ve sin desplazar de lado y la acción queda debajo, a la vista.
 *
 * Estructura (de arriba abajo): título + insignia · datos en dos columnas · detalle · acciones.
 * - `title`: qué es el registro («Pensión · Septiembre»). Es texto, no un encabezado: una lista larga no debe
 *   llenar el índice de encabezados del lector de pantalla.
 * - `fields`: los datos, en grilla de dos columnas. Para algo más rico que texto, proyectar contenido normal.
 * - `muted`: registro sin efecto (anulado): texto gris y tachado.
 * - Slots: `[badge]` (junto al título), `[detail]` (nota bajo los datos) y `[actions]` (botones; cada uno con su
 *   texto oculto para lector de pantalla, como en la tabla). Los botones llegan a 44 px de alto.
 *
 * ```html
 * <app-record-card-list>
 *   @for (cargo of cargos(); track cargo.cargoId) {
 *     <app-record-card [title]="concepto(cargo)" [fields]="datos(cargo)" [muted]="anulado(cargo)">
 *       <edu-tag badge [value]="estado(cargo)" />
 *       <edu-button actions label="Ajustar" [text]="true" size="small" />
 *     </app-record-card>
 *   }
 * </app-record-card-list>
 * ```
 *
 * La decisión «tabla o tarjetas» es de quien la usa (`injectIsMobile`); este componente solo dibuja la tarjeta.
 */
@Component({
	selector: 'app-record-card',
	standalone: true,
	changeDetection: ChangeDetectionStrategy.OnPush,
	host: { role: 'listitem', '[class.record-card--muted]': 'muted()' },
	templateUrl: './record-card.component.html',
	styleUrl: './record-card.component.scss',
})
export class RecordCardComponent {
	readonly title = input.required<string>();
	readonly fields = input<readonly RecordCardField[]>([]);
	readonly muted = input(false);
}
