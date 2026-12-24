import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { MesesPagadosCelda } from '@data/models';
import { MesesPagadosCeldaComponent } from './meses-pagados-celda.component';
import { ESTADOS_LEYENDA, ESTADO_VISUAL } from './meses-pagados.logic';

interface ItemLeyenda {
	celda: MesesPagadosCelda;
	descripcion: string;
	nombre: string;
}

/** Leyenda de los 7 estados, con la misma celda que usa la matriz. Presentacional y sin entradas. */
@Component({
	selector: 'app-meses-pagados-leyenda',
	standalone: true,
	imports: [MesesPagadosCeldaComponent],
	template: `
		@if (compacta()) {
			<section class="leyenda-linea" aria-label="Leyenda de estados" data-testid="leyenda-linea">
				<div class="leyenda-linea__fila">
					<span class="leyenda-linea__titulo">Cómo leer:</span>
					<ul class="leyenda-linea__lista">
						@for (item of items; track item.nombre) {
							<li><app-meses-pagados-celda [celda]="item.celda" [columna]="item.nombre" /></li>
						}
					</ul>
				</div>
				<details class="leyenda-linea__detalle">
					<summary>Qué significa cada estado</summary>
					<ul class="leyenda__lista">
						@for (item of items; track item.nombre) {
							<li class="leyenda__item">
								<span class="leyenda__nombre">{{ item.nombre }}</span>
								<span class="leyenda__desc">{{ item.descripcion }}</span>
							</li>
						}
					</ul>
				</details>
			</section>
		} @else {
			<section class="leyenda" aria-label="Leyenda de estados">
				@if (conTitulo()) {
					<h3 class="leyenda__titulo">Cómo leer la matriz</h3>
				}
				<ul class="leyenda__lista">
					@for (item of items; track item.nombre) {
						<li class="leyenda__item">
							<app-meses-pagados-celda [celda]="item.celda" [columna]="item.nombre" />
							<span class="leyenda__desc">{{ item.descripcion }}</span>
						</li>
					}
				</ul>
			</section>
		}
	`,
	styleUrl: './meses-pagados-leyenda.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MesesPagadosLeyendaComponent {
	/** Sin título cuando la leyenda va dentro de un desplegable que ya lo dice (sin filas, A4-P08). */
	readonly conTitulo = input(true);
	/** Línea visible encima de la matriz (sin tarjeta); el detalle de cada estado queda plegado. */
	readonly compacta = input(false);

	protected readonly items: ItemLeyenda[] = ESTADOS_LEYENDA.map((estado) => ({
		celda: { estado, saldo: 0 },
		descripcion: ESTADO_VISUAL[estado].descripcion,
		nombre: ESTADO_VISUAL[estado].texto,
	}));
}
