// #region Imports
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import type { FaltaParaPromover } from './ficha-form.validation';
// #endregion

export type SeccionFicha = 'postulante' | 'familia' | 'padre' | 'madre' | 'apoderado' | 'responsable' | 'laboral' | 'hermanos';

const ETIQUETAS: Readonly<Record<SeccionFicha, string>> = {
	postulante: 'Postulante',
	familia: 'Familia',
	padre: 'Padre',
	madre: 'Madre',
	apoderado: 'Apoderado',
	responsable: 'Responsable económico',
	laboral: 'Datos laborales',
	hermanos: 'Hermanos',
};

/** Índice según lo que la ficha muestra: solo los familiares activos y, en el modo vacacional, solo el postulante. */
export function seccionesVisibles(familiares: readonly ('padre' | 'madre' | 'apoderado')[], reducido: boolean): { id: SeccionFicha; etiqueta: string }[] {
	const ids: SeccionFicha[] = reducido ? ['postulante'] : ['postulante', 'familia', ...familiares, 'responsable', 'laboral', 'hermanos'];
	return ids.map((id) => ({ id, etiqueta: ETIQUETAS[id] }));
}

/**
 * Resumen de la ficha: índice de secciones y «qué falta para poder promover». A 375 px pasa arriba y se pliega
 * (`<details>`). Presentacional: la lista de faltantes la calcula `faltaParaPromover` (provisional hasta el brief 1003).
 */
@Component({
	selector: 'app-ficha-resumen',
	standalone: true,
	template: `
		<details class="resumen" [open]="abierto()">
			<summary>
				Resumen de la ficha
				@if (promocion()) {
					@if (exigidos().length > 0) {
						<span class="resumen__cuenta">{{ exigidos().length }} por completar para promover</span>
					} @else {
						<span class="resumen__ok">Lista para promover</span>
					}
				}
			</summary>

			<nav aria-label="Secciones de la ficha">
				<ol class="resumen__indice">
					@for (s of secciones(); track s.id) {
						<li><button type="button" class="resumen__enlace" (click)="ir.emit(s.id)">{{ s.etiqueta }}</button></li>
					}
				</ol>
			</nav>

			@if (promocion()) {
			<section aria-labelledby="falta-titulo">
				<h3 id="falta-titulo">Para poder promoverla a estudiante</h3>
				@if (exigidos().length === 0) {
					<p class="resumen__nota">Tiene lo que la promoción exige. La sede se elige al promover.</p>
				} @else {
					<ul class="resumen__falta">
						@for (f of exigidos(); track f.clave) {
							<li><button type="button" class="resumen__enlace" (click)="ir.emit(f.seccion)">{{ f.etiqueta }}</button></li>
						}
					</ul>
				}
				@if (recomendados().length > 0) {
					<h3 id="recomendado-titulo">Recomendado, no bloquea</h3>
					<ul class="resumen__falta" aria-labelledby="recomendado-titulo">
						@for (f of recomendados(); track f.clave) {
							<li><button type="button" class="resumen__enlace" (click)="ir.emit(f.seccion)">{{ f.etiqueta }}</button></li>
						}
					</ul>
					<p class="resumen__nota">Sin responsable, el estudiante queda con el apoderado vacío y sus hermanos no se agrupan por correo.</p>
				}
				<p class="resumen__nota">Puedes guardar con menos: solo el año y el DNI del postulante (o sus nombres y apellido paterno) son obligatorios.</p>
			</section>
			}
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
			font-weight: 700;
			cursor: pointer;
		}
		.resumen__cuenta {
			font-weight: 600;
			color: var(--orange-700, #b45309);
		}
		.resumen__ok {
			font-weight: 600;
			color: var(--green-700, #15803d);
		}
		h3 {
			margin: 0.75rem 0 0.25rem;
			font-size: 0.875rem;
		}
		.resumen__indice,
		.resumen__falta {
			margin: 0.25rem 0;
			padding-left: 1.25rem;
		}
		.resumen__enlace {
			/* En bloque, no en línea: con el texto partido en dos líneas la viñeta se pegaba a la última. */
			display: block;
			min-height: 2.75rem;
			padding: 0;
			border: 0;
			background: transparent;
			color: var(--pagos-link-color, var(--primary-color));
			font: inherit;
			text-align: left;
			text-decoration: underline;
			cursor: pointer;
		}
		.resumen__enlace:focus-visible {
			outline: 2px solid var(--primary-color);
			outline-offset: 2px;
		}
		.resumen__nota {
			margin: 0.5rem 0 0;
			color: var(--text-color-secondary);
		}
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FichaResumenComponent {
	readonly faltan = input<FaltaParaPromover[]>([]);
	/** Abierto por defecto en escritorio; el padre lo pliega en móvil. */
	readonly abierto = input(true);
	/** `false` en la ficha de un alumno: ya es estudiante, no hay nada que promover y el panel solo sirve de índice. */
	readonly promocion = input(true);

	/** Familiares activos («Cuenta con»): solo ellos aparecen en el índice. */
	readonly familiares = input<readonly ('padre' | 'madre' | 'apoderado')[]>([]);
	/** Modo vacacional: el formulario reducido solo tiene la sección del postulante. */
	readonly reducido = input(false);

	readonly ir = output<SeccionFicha>();

	protected readonly secciones = computed(() => seccionesVisibles(this.familiares(), this.reducido()));
	protected readonly exigidos = computed(() => this.faltan().filter((f) => f.nivel === 'exigido'));
	protected readonly recomendados = computed(() => this.faltan().filter((f) => f.nivel === 'recomendado'));
}
