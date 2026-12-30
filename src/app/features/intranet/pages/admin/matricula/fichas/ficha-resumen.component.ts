// #region Imports
import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';

import type { EstadoPaso, GrupoFalta, PasoId, ResumenFicha } from './ficha-form.pasos';
import { etiquetaDePaso, etiquetaDeSubpaso } from './ficha-form.pasos';
import type { ItemFalta } from './ficha-form.resumen';
// #endregion

const TEXTO_ESTADO: Readonly<Record<EstadoPaso, string>> = { vacio: 'Sin datos', incompleto: 'Incompleto', completo: 'Completo' };
const ICONO_ESTADO: Readonly<Record<EstadoPaso, string>> = { vacio: 'pi pi-circle', incompleto: 'pi pi-minus-circle', completo: 'pi pi-check-circle' };

/**
 * «Qué falta» de la ficha: por defecto solo lo inmediatamente necesario para matricular (lista corta con su total) y un
 * botón «Ver más» que despliega el resto agrupado por paso. Cada dato es un botón que lleva al paso (y subpestaña) y
 * enfoca el campo. Presentacional: el cálculo viene del facade (`resumen()`). En pantallas angostas pasa arriba y se
 * pliega (`<details>`).
 */
@Component({
	selector: 'app-ficha-resumen',
	standalone: true,
	template: `
		<details class="resumen" [open]="abierto()">
			<summary data-testid="resumen-titulo">
				<span class="resumen__titulo">Qué falta</span>
				<span class="resumen__total" [class.resumen__total--ok]="resumen().totales.necesarios === 0" data-testid="resumen-total">{{ textoTotal() }}</span>
			</summary>

			@if (resumen().necesarios.length > 0) {
				<ul class="lista" data-testid="resumen-necesarios">
					@for (item of resumen().necesarios; track item.campo) {
						<li>
							<button type="button" class="item" [attr.data-testid]="'resumen-item-' + item.campo" (click)="ir.emit(item)">
								<span class="item__texto">{{ item.etiqueta }}</span>
								<span class="item__donde">{{ donde(item) }}</span>
							</button>
						</li>
					}
				</ul>
				<button type="button" class="resumen__siguiente" data-testid="resumen-siguiente" (click)="irAlPrimero()">
					<i class="pi pi-arrow-right" aria-hidden="true"></i> Completar el siguiente
				</button>
			} @else {
				<p class="resumen__nota resumen__nota--ok" data-testid="resumen-nada">Todo lo necesario ya está completo.</p>
			}

			@if (resumen().totales.otros > 0) {
				<button
					type="button"
					class="resumen__mas"
					data-testid="resumen-ver-mas"
					aria-controls="resumen-mas"
					[attr.aria-expanded]="verMas()"
					(click)="verMas.set(!verMas())"
				>
					{{ verMas() ? 'Ver menos' : 'Ver más (' + resumen().totales.otros + ')' }}
					<i [class]="verMas() ? 'pi pi-chevron-up' : 'pi pi-chevron-down'" aria-hidden="true"></i>
				</button>

				@if (verMas()) {
					<div id="resumen-mas" data-testid="resumen-mas">
						@for (g of gruposConOtros(); track g.paso) {
							<section class="grupo" [attr.aria-labelledby]="'resumen-' + g.paso" [attr.data-testid]="'resumen-grupo-' + g.paso">
								<h3 class="grupo__titulo" [id]="'resumen-' + g.paso">
									<button type="button" class="grupo__paso" [attr.aria-current]="g.paso === pasoActual() ? 'step' : null" (click)="irPaso.emit(g.paso)">
										<span class="estado" role="img" [attr.aria-label]="texto[g.estado]" [attr.title]="texto[g.estado]" [attr.data-estado]="g.estado">
											<i [class]="icono[g.estado]" aria-hidden="true"></i>
										</span>
										<span class="grupo__nombre">{{ g.etiqueta }}</span>
									</button>
								</h3>
								<ul class="lista">
									@for (item of otrosDe(g); track item.campo) {
										<li>
											<button type="button" class="item" [attr.data-testid]="'resumen-item-' + item.campo" (click)="ir.emit(item)">
												<span class="item__texto">{{ item.etiqueta }}</span>
												@if (item.subpaso !== null) {
													<span class="item__donde">{{ nombreSubpaso(item) }}</span>
												}
											</button>
										</li>
									}
								</ul>
							</section>
						}
					</div>
				}
			}
		</details>
	`,
	styles: `
		.resumen {
			padding: 0.5rem 0.75rem;
			border: 1px solid var(--surface-300);
			border-radius: 8px;
			font-size: 0.8125rem;
		}
		summary {
			display: flex;
			flex-wrap: wrap;
			gap: 0.125rem 0.75rem;
			align-items: center;
			min-height: 2.75rem;
			cursor: pointer;
		}
		summary:focus-visible {
			outline: 2px solid var(--primary-color);
			outline-offset: 2px;
		}
		.resumen__titulo {
			font-size: 0.875rem;
			font-weight: 700;
		}
		.resumen__total {
			font-weight: 700;
			color: var(--orange-700, #b45309);
		}
		.resumen__total--ok {
			color: var(--green-700, #15803d);
		}
		.lista {
			margin: 0;
			padding: 0;
			list-style: none;
		}
		.item {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 0.5rem;
			width: 100%;
			min-height: 2.75rem;
			padding: 0.25rem 0.5rem;
			border: 0;
			border-radius: 6px;
			background: transparent;
			color: var(--primary-text-color, #0c7da0);
			font: inherit;
			text-align: left;
			cursor: pointer;
		}
		.item__texto {
			text-decoration: underline;
		}
		.item__donde {
			flex: none;
			font-size: 0.6875rem;
			font-weight: 600;
			color: var(--text-color-secondary);
		}
		.resumen__siguiente,
		.resumen__mas {
			display: inline-flex;
			align-items: center;
			justify-content: center;
			gap: 0.5rem;
			width: 100%;
			min-height: 2.75rem;
			margin-top: 0.25rem;
			padding: 0 0.75rem;
			border-radius: var(--border-radius, 6px);
			background: transparent;
			color: var(--primary-text-color, #0c7da0);
			font: inherit;
			font-weight: 600;
			cursor: pointer;
		}
		.resumen__siguiente {
			border: 1px solid var(--primary-color);
		}
		.resumen__mas {
			border: 0;
		}
		.grupo {
			border-top: 1px solid var(--surface-200, var(--surface-300));
			padding-top: 0.125rem;
		}
		.grupo__titulo {
			margin: 0;
			font-size: 0.8125rem;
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
		.estado[data-estado='completo'] {
			color: var(--green-700, #15803d);
		}
		.estado[data-estado='incompleto'] {
			color: var(--orange-700, #b45309);
		}
		.estado[data-estado='vacio'] {
			color: var(--text-color-secondary);
		}
		.item:focus-visible,
		.grupo__paso:focus-visible,
		.resumen__siguiente:focus-visible,
		.resumen__mas:focus-visible {
			outline: 2px solid var(--primary-color);
			outline-offset: 2px;
		}
		.resumen__nota {
			margin: 0.25rem 0;
			color: var(--text-color-secondary);
		}
		.resumen__nota--ok {
			color: var(--green-700, #15803d);
			font-weight: 600;
		}
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FichaResumenComponent {
	readonly resumen = input.required<ResumenFicha>();
	readonly pasoActual = input<PasoId>('alumno');
	/** Abierto por defecto en escritorio; el padre lo pliega en móvil. */
	readonly abierto = input(true);
	/** `false` en la ficha de un alumno que ya es estudiante: no hay nada que matricular y el título no habla de matrícula. */
	readonly promocion = input(true);

	/** Un dato que falta: el padre va a su paso y subpestaña y enfoca el campo. */
	readonly ir = output<ItemFalta>();
	/** Solo ir a un paso (sin enfocar nada). */
	readonly irPaso = output<PasoId>();

	/** «Ver más» desplegado: muestra lo que falta más allá de lo necesario. */
	protected readonly verMas = signal(false);

	protected readonly texto = TEXTO_ESTADO;
	protected readonly icono = ICONO_ESTADO;

	protected textoTotal(): string {
		const t = this.resumen().totales;
		if (this.promocion()) return t.texto;
		return t.necesarios === 0 ? 'Lo principal está completo' : t.texto.replace(' para matricular', '');
	}

	/** Pasos que tienen algo más por completar (los que solo tenían datos necesarios no aparecen en «Ver más»). */
	protected gruposConOtros(): GrupoFalta[] {
		return this.resumen().grupos.filter((g) => g.otros > 0);
	}

	protected otrosDe(grupo: GrupoFalta): ItemFalta[] {
		return grupo.items.filter((i) => i.nivel === 'otro');
	}

	/** «Alumno · Contacto» o solo el paso: dónde se completa el dato. */
	protected donde(item: ItemFalta): string {
		const paso = etiquetaDePaso(item.paso);
		return item.subpaso === null ? paso : `${paso} · ${etiquetaDeSubpaso(item.subpaso)}`;
	}

	protected nombreSubpaso(item: ItemFalta): string {
		return item.subpaso === null ? '' : etiquetaDeSubpaso(item.subpaso);
	}

	protected irAlPrimero(): void {
		const primero = this.resumen().siguienteNecesario;
		if (primero !== null) this.ir.emit(primero);
	}
}
