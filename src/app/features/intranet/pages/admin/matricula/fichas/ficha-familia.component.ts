// #region Imports
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import type { FichaViveConRol } from '@data/models';
import type { BloquePersona, FamiliaresActivos } from './ficha-form.model';
import { FichaOpcionesComponent, type OpcionFicha } from './ficha-opciones.component';
// #endregion

const FAMILIARES: readonly OpcionFicha<BloquePersona>[] = [
	{ valor: 'padre', etiqueta: 'Padre' },
	{ valor: 'madre', etiqueta: 'Madre' },
	{ valor: 'apoderado', etiqueta: 'Apoderado' },
];

const ETIQUETA_VIVE_CON: Readonly<Record<FichaViveConRol, string>> = {
	PADRE: 'Padre',
	MADRE: 'Madre',
	AMBOS: 'Ambos',
	APODERADO: 'Apoderado',
};

/**
 * Selectores rápidos de la familia: «Cuenta con» (padre, madre, apoderado: varios) y «Vive con» (uno; solo las
 * opciones cuyos familiares están activos). Presentacional: las reglas viven en el facade. Quien vive con el alumno
 * comparte su domicilio (INV-PG34): la leyenda lo avisa para que no se teclee dos veces.
 */
@Component({
	selector: 'app-ficha-familia',
	standalone: true,
	imports: [FichaOpcionesComponent],
	template: `
		<div class="familia">
			<div class="familia__fila" data-campo="familiaresActivos">
				<span id="familia-cuenta-con-label" class="familia__etiqueta">Cuenta con</span>
				<app-ficha-opciones
					etiquetaId="familia-cuenta-con-label"
					testid="ficha-cuenta-con"
					[opciones]="familiares"
					[activos]="listaActivos()"
					[deshabilitado]="soloLectura()"
					(elegir)="alternar.emit($any($event))"
				/>
			</div>

			<div class="familia__fila" data-campo="viveConRol">
				<span id="familia-vive-con-label" class="familia__etiqueta">Vive con</span>
				@if (opcionesViveCon().length > 0) {
					<app-ficha-opciones
						etiquetaId="familia-vive-con-label"
						testid="ficha-vive-con"
						[opciones]="opcionesVive()"
						[activos]="viveCon()"
						[deshabilitado]="soloLectura()"
						(elegir)="elegirViveCon.emit($any($event))"
					/>
					<small>El domicilio del alumno se copia a esa persona: se escribe una sola vez.</small>
				} @else {
					<small data-testid="ficha-vive-con-vacio">Elige arriba con quién cuenta la ficha para poder indicar con quién vive.</small>
				}
				@if (error(); as e) {
					<small class="familia__error" role="alert">{{ e }}</small>
				}
			</div>
		</div>
	`,
	styles: `
		.familia {
			display: flex;
			flex-direction: column;
			gap: 1rem;
		}
		.familia__fila {
			display: flex;
			flex-direction: column;
			gap: 0.375rem;
			font-size: 0.8125rem;
		}
		.familia__etiqueta {
			font-weight: 600;
		}
		small {
			color: var(--text-color-secondary);
		}
		.familia__error {
			color: var(--red-600, #b91c1c);
			font-weight: 600;
		}
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FichaFamiliaComponent {
	readonly activos = input.required<FamiliaresActivos>();
	readonly opcionesViveCon = input<readonly FichaViveConRol[]>([]);
	readonly viveCon = input<FichaViveConRol | null>(null);
	readonly error = input<string | null>(null);
	readonly soloLectura = input(false);

	/** Interruptor de un familiar de «Cuenta con». */
	readonly alternar = output<BloquePersona>();
	readonly elegirViveCon = output<FichaViveConRol>();

	protected readonly familiares = FAMILIARES;
	protected readonly listaActivos = computed(() => FAMILIARES.map((f) => f.valor).filter((b) => this.activos()[b]));
	protected readonly opcionesVive = computed<OpcionFicha[]>(() =>
		this.opcionesViveCon().map((valor) => ({ valor, etiqueta: ETIQUETA_VIVE_CON[valor] })),
	);
}
