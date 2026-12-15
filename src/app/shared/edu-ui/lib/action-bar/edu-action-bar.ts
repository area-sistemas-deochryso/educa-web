import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/**
 * Barra de acciones pegada al pie con contador de selección. No se renderiza con `count = 0`.
 * La página cuenta y arma el texto (`summary`: «3 seleccionados»); aquí solo se presenta.
 * Un `aria-live` persistente (oculto a la vista) anuncia el resumen cuando aparece o cambia.
 * `Esc` con el foco dentro de la barra, o «Quitar selección», emiten `cleared`.
 * Reserva a la derecha el hueco del FAB global «Acciones» (mismo criterio que la barra de cambios sin guardar).
 */
@Component({
	selector: 'edu-action-bar',
	standalone: true,
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<span class="edu-action-bar__live" aria-live="polite">{{ count() > 0 ? summary() : '' }}</span>
		@if (count() > 0) {
			<div class="edu-action-bar" role="region" [attr.aria-label]="label()" (keydown.escape)="cleared.emit()">
				<span class="edu-action-bar__summary">{{ summary() }}</span>
				<div class="edu-action-bar__actions">
					<ng-content select="[actions]"></ng-content>
				</div>
				<button type="button" class="edu-action-bar__clear" (click)="cleared.emit()">Quitar selección</button>
			</div>
		}
	`,
	styleUrl: './edu-action-bar.scss',
})
export class EduActionBar {
	/** Cantidad ya contada por la página. `0` oculta la barra. */
	readonly count = input.required<number>();
	readonly summary = input.required<string>();
	/** Nombre de la región, p. ej. «Acciones sobre la selección». */
	readonly label = input('Acciones sobre la selección');
	readonly cleared = output<void>();
}
