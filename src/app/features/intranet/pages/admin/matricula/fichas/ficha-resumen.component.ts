// #region Imports
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import type { EstadoPaso, PasoId, ResumenFicha } from './ficha-form.pasos';
import type { ItemFalta } from './ficha-form.resumen';
// #endregion

const TEXTO_ESTADO: Readonly<Record<EstadoPaso, string>> = { vacio: 'Sin datos', incompleto: 'Incompleto', completo: 'Completo' };
const ICONO_ESTADO: Readonly<Record<EstadoPaso, string>> = { vacio: 'pi pi-circle', incompleto: 'pi pi-minus-circle', completo: 'pi pi-check-circle' };

/**
 * «Qué falta» de la ficha: por cada paso, su estado y los datos concretos que faltan (lo esencial primero). Cada dato
 * es un botón que lleva al paso y enfoca el campo. Presentacional: el cálculo viene del facade (`resumen()`). A 375 px
 * pasa arriba y se pliega (`<details>`).
 */
@Component({
	selector: 'app-ficha-resumen',
	standalone: true,
	template: `
		<details class="resumen" [open]="abierto()">
			<summary data-testid="resumen-titulo">
				<span class="resumen__titulo">Qué falta</span>
				<span class="resumen__total" [class.resumen__total--ok]="resumen().totales.esenciales === 0" data-testid="resumen-total">{{ textoTotal() }}</span>
			</summary>

			@if (resumen().siguienteEsencial; as siguiente) {
				<button type="button" class="resumen__siguiente" data-testid="resumen-siguiente" (click)="ir.emit(siguiente)">
					<i class="pi pi-arrow-right" aria-hidden="true"></i> Ir al siguiente dato esencial
				</button>
			}

			@if (resumen().totales.total === 0) {
				<p class="resumen__nota" data-testid="resumen-nada">No falta ningún dato.</p>
			}

			@for (g of resumen().grupos; track g.paso) {
				<section class="grupo" [attr.aria-labelledby]="'resumen-' + g.paso" [attr.data-testid]="'resumen-grupo-' + g.paso">
					<h3 class="grupo__titulo" [id]="'resumen-' + g.paso">
						<button type="button" class="grupo__paso" [attr.aria-current]="g.paso === pasoActual() ? 'step' : null" (click)="irPaso.emit(g.paso)">
							<i [class]="icono[g.estado]" [attr.data-estado]="g.estado" aria-hidden="true"></i>
							<span class="grupo__nombre">{{ g.etiqueta }}</span>
							<span class="grupo__estado">{{ texto[g.estado] }}</span>
						</button>
					</h3>
					@if (g.items.length === 0) {
						<p class="resumen__nota resumen__nota--ok">Nada pendiente.</p>
					} @else {
						<ul class="grupo__items">
							@for (item of g.items; track item.campo) {
								<li>
									<button type="button" class="item" [attr.data-testid]="'resumen-item-' + item.campo" (click)="ir.emit(item)">
										<span class="item__texto">{{ item.etiqueta }}</span>
										<span class="item__marcas">
											@if (item.nivel === 'esencial') {
												<span class="marca marca--esencial">Esencial</span>
											} @else {
												<span class="marca">Para después</span>
											}
											@if (item.paraPromover && promocion()) {
												<span class="marca marca--promover">Necesario para matricular</span>
											}
										</span>
									</button>
								</li>
							}
						</ul>
					}
				</section>
			}

			<p class="resumen__nota">Puedes guardar con menos: el año y el DNI del alumno (o sus nombres y apellido paterno) son lo único obligatorio.</p>
		</details>
	`,
	styles: `
		.resumen {
			padding: 0.75rem 1rem;
			border: 1px solid var(--surface-300);
			border-radius: 8px;
			font-size: 0.875rem;
		}
		summary {
			display: flex;
			flex-wrap: wrap;
			gap: 0.25rem 0.75rem;
			align-items: center;
			min-height: 2.75rem;
			cursor: pointer;
		}
		summary:focus-visible {
			outline: 2px solid var(--primary-color);
			outline-offset: 2px;
		}
		.resumen__titulo {
			font-weight: 700;
		}
		.resumen__total {
			font-weight: 700;
			color: var(--orange-700, #b45309);
		}
		.resumen__total--ok {
			color: var(--green-700, #15803d);
		}
		.resumen__siguiente {
			display: inline-flex;
			align-items: center;
			gap: 0.5rem;
			width: 100%;
			min-height: 2.75rem;
			margin: 0.25rem 0 0.5rem;
			padding: 0 0.75rem;
			border: 1px solid var(--primary-color);
			border-radius: var(--border-radius, 6px);
			background: transparent;
			color: var(--primary-text-color, #0c7da0);
			font: inherit;
			font-weight: 600;
			cursor: pointer;
		}
		.grupo {
			border-top: 1px solid var(--surface-200, var(--surface-300));
			padding-top: 0.25rem;
		}
		.grupo__titulo {
			margin: 0;
			font-size: 0.875rem;
		}
		.grupo__paso {
			display: flex;
			align-items: center;
			gap: 0.5rem;
			width: 100%;
			min-height: 2.75rem;
			padding: 0;
			border: 0;
			background: transparent;
			color: var(--text-color);
			font: inherit;
			font-weight: 700;
			text-align: left;
			cursor: pointer;
		}
		.grupo__paso[aria-current='step'] .grupo__nombre {
			text-decoration: underline;
		}
		.grupo__estado {
			margin-left: auto;
			font-size: 0.75rem;
			font-weight: 600;
			color: var(--text-color-secondary);
		}
		i[data-estado='completo'] {
			color: var(--green-700, #15803d);
		}
		i[data-estado='incompleto'] {
			color: var(--orange-700, #b45309);
		}
		i[data-estado='vacio'] {
			color: var(--text-color-secondary);
		}
		.grupo__items {
			margin: 0 0 0.5rem;
			padding: 0;
			list-style: none;
		}
		.item {
			display: flex;
			flex-direction: column;
			align-items: flex-start;
			gap: 0.125rem;
			width: 100%;
			min-height: 2.75rem;
			padding: 0.375rem 0.5rem 0.375rem 1.75rem;
			border: 0;
			border-radius: 6px;
			background: transparent;
			color: var(--pagos-link-color, var(--primary-color));
			font: inherit;
			text-align: left;
			cursor: pointer;
		}
		.item__texto {
			text-decoration: underline;
		}
		.item__marcas {
			display: flex;
			flex-wrap: wrap;
			gap: 0.25rem;
		}
		.marca {
			padding: 0 0.375rem;
			border: 1px solid var(--surface-400);
			border-radius: 4px;
			font-size: 0.6875rem;
			font-weight: 600;
			color: var(--text-color-secondary);
		}
		.marca--esencial {
			border-color: var(--orange-700, #b45309);
			color: var(--orange-700, #b45309);
		}
		.marca--promover {
			border-color: var(--blue-700, #1d4ed8);
			color: var(--blue-700, #1d4ed8);
		}
		.item:focus-visible,
		.grupo__paso:focus-visible,
		.resumen__siguiente:focus-visible {
			outline: 2px solid var(--primary-color);
			outline-offset: 2px;
		}
		.resumen__nota {
			margin: 0.25rem 0 0.5rem;
			color: var(--text-color-secondary);
		}
		.resumen__nota--ok {
			padding-left: 1.75rem;
		}
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FichaResumenComponent {
	readonly resumen = input.required<ResumenFicha>();
	readonly pasoActual = input<PasoId>('alumno');
	/** Abierto por defecto en escritorio; el padre lo pliega en móvil. */
	readonly abierto = input(true);
	/** `false` en la ficha de un alumno: ya es estudiante y no hay nada que matricular, así que no se marca «Necesario para matricular». */
	readonly promocion = input(true);

	/** Un dato que falta: el padre va a su paso y enfoca el campo. */
	readonly ir = output<ItemFalta>();
	/** Solo ir a un paso (sin enfocar nada). */
	readonly irPaso = output<PasoId>();

	protected readonly texto = TEXTO_ESTADO;
	protected readonly icono = ICONO_ESTADO;

	protected textoTotal(): string {
		const t = this.resumen().totales;
		return t.despues > 0 ? `${t.texto} · ${t.despues} para después` : t.texto;
	}
}
