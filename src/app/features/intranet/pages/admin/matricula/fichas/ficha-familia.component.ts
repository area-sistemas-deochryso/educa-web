// #region Imports
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import type { FichaRolFamiliar } from '@data/models';
import { ETIQUETA_ROL_FAMILIAR, type BloquePersona, type FamiliaresActivos } from './ficha-form.model';
import { FichaOpcionesComponent, type OpcionFicha } from './ficha-opciones.component';
// #endregion

const FAMILIARES: readonly OpcionFicha<BloquePersona>[] = [
	{ valor: 'padre', etiqueta: 'Padre' },
	{ valor: 'madre', etiqueta: 'Madre' },
	{ valor: 'apoderado', etiqueta: 'Apoderado' },
];

/**
 * Selectores rápidos de la familia, los tres de selección múltiple (se marcan y desmarcan como casillas): «Cuenta con»
 * (padre, madre, apoderado), «Vive con» y «Responsable económico» (solo entre quienes están en «Cuenta con»).
 * Presentacional: las reglas viven en el facade. Quien vive con el alumno comparte su domicilio (INV-PG34): la leyenda
 * lo avisa para que no se teclee dos veces.
 */
@Component({
	selector: 'app-ficha-familia',
	standalone: true,
	imports: [FichaOpcionesComponent],
	template: `
		<div class="familia">
			<div class="familia__fila" data-campo="familiaresActivos">
				<span id="familia-cuenta-con-label" class="familia__etiqueta">Cuenta con</span>
				<div class="familia__opciones">
					<app-ficha-opciones
						etiquetaId="familia-cuenta-con-label"
						testid="ficha-cuenta-con"
						[opciones]="familiares"
						[activos]="listaActivos()"
						[deshabilitado]="soloLectura()"
						(elegir)="alternar.emit($any($event))"
					/>
				</div>
			</div>

			<div class="familia__fila" data-campo="viveConRoles">
				<span id="familia-vive-con-label" class="familia__etiqueta">Vive con</span>
				<div class="familia__opciones">
					@if (opcionesViveCon().length > 0) {
						<app-ficha-opciones
							etiquetaId="familia-vive-con-label"
							testid="ficha-vive-con"
							[opciones]="opcionesVive()"
							[activos]="viveConRoles()"
							[deshabilitado]="soloLectura()"
							(elegir)="alternarViveCon.emit($any($event))"
						/>
						<small>Puedes marcar varios. El domicilio del alumno se copia a quienes marques.</small>
					} @else {
						<small data-testid="ficha-vive-con-vacio">Primero marca con quién cuenta el alumno.</small>
					}
					@if (errorViveCon(); as e) {
						<small class="familia__error" role="alert">{{ e }}</small>
					}
				</div>
			</div>

			<div class="familia__fila" data-campo="responsableRoles">
				<span id="familia-responsable-label" class="familia__etiqueta">Responsable económico</span>
				<div class="familia__opciones">
					@if (opcionesResponsable().length > 0) {
						<app-ficha-opciones
							etiquetaId="familia-responsable-label"
							testid="ficha-responsable"
							[opciones]="opcionesResp()"
							[activos]="responsableRoles()"
							[deshabilitado]="soloLectura()"
							(elegir)="alternarResponsable.emit($any($event))"
						/>
					} @else {
						<small data-testid="ficha-responsable-vacio">Primero marca con quién cuenta el alumno.</small>
					}
					@if (errorResponsable(); as e) {
						<small class="familia__error" role="alert">{{ e }}</small>
					}
				</div>
			</div>
		</div>
	`,
	styles: `
		.familia {
			display: flex;
			flex-direction: column;
			gap: 0.5rem;
		}
		.familia__fila {
			display: grid;
			grid-template-columns: 11rem minmax(0, 1fr);
			gap: 0.25rem 0.75rem;
			align-items: start;
			font-size: 0.8125rem;
		}
		.familia__etiqueta {
			display: flex;
			align-items: center;
			min-height: 2.75rem;
			font-weight: 600;
		}
		.familia__opciones {
			display: flex;
			flex-direction: column;
			gap: 0.25rem;
			justify-content: center;
			min-height: 2.75rem;
		}
		small {
			color: var(--text-color-secondary);
		}
		.familia__error {
			color: var(--red-600, #b91c1c);
			font-weight: 600;
		}
		@media (max-width: 640px) {
			.familia__fila {
				grid-template-columns: minmax(0, 1fr);
			}
			.familia__etiqueta {
				min-height: 0;
			}
		}
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FichaFamiliaComponent {
	readonly activos = input.required<FamiliaresActivos>();
	/** Roles que se ofrecen en «Vive con»: los de los familiares activos. */
	readonly opcionesViveCon = input<readonly FichaRolFamiliar[]>([]);
	/** Roles marcados en «Vive con». */
	readonly viveConRoles = input<readonly FichaRolFamiliar[]>([]);
	/** Roles que se ofrecen como responsable económico: los de los familiares activos. */
	readonly opcionesResponsable = input<readonly FichaRolFamiliar[]>([]);
	/** Roles marcados como responsable económico. */
	readonly responsableRoles = input<readonly FichaRolFamiliar[]>([]);
	readonly errorViveCon = input<string | null>(null);
	readonly errorResponsable = input<string | null>(null);
	readonly soloLectura = input(false);

	/** Interruptor de un familiar de «Cuenta con». */
	readonly alternar = output<BloquePersona>();
	/** Marca o desmarca un rol de «Vive con». */
	readonly alternarViveCon = output<FichaRolFamiliar>();
	/** Marca o desmarca un rol de responsable económico. */
	readonly alternarResponsable = output<FichaRolFamiliar>();

	protected readonly familiares = FAMILIARES;
	protected readonly listaActivos = computed(() => FAMILIARES.map((f) => f.valor).filter((b) => this.activos()[b]));
	protected readonly opcionesVive = computed<OpcionFicha[]>(() => this.opcionesViveCon().map((valor) => ({ valor, etiqueta: ETIQUETA_ROL_FAMILIAR[valor] })));
	protected readonly opcionesResp = computed<OpcionFicha[]>(() => this.opcionesResponsable().map((valor) => ({ valor, etiqueta: ETIQUETA_ROL_FAMILIAR[valor] })));
}
