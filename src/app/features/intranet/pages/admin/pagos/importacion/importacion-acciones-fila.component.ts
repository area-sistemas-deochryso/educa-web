// #region Imports
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { EduButton, type EduPassThrough, EduSelect } from '@edu-ui';
import type { FilaVista } from './importacion.logic';
// #endregion

/**
 * Lo que se puede hacer con una fila: elegir el alumno, descartarla o deshacer el descarte (C2-P04). Lo comparten la
 * tabla y las tarjetas del móvil. «Descartar fila» y «Deshacer» son el mismo botón, para no perder el foco. Presentacional.
 */
@Component({
	selector: 'app-importacion-acciones-fila',
	standalone: true,
	imports: [FormsModule, EduButton, EduSelect],
	template: `
		@if (fila().estado === 'SIN_RESOLVER') {
			@if (fila().candidatos.length > 0) {
				<edu-select
					[options]="fila().candidatos"
					[ngModel]="null"
					(ngModelChange)="resolver.emit($event)"
					optionLabel="label"
					optionValue="value"
					placeholder="Elige el alumno"
					[disabled]="ocupado()"
					appendTo="body"
					[pt]="ptSelector()"
				/>
			} @else {
				<span class="sin-candidatos">No hay a quién elegir: corrige la fila en el Excel y vuelve a subirlo.</span>
			}
		}
		<edu-button
			[label]="descartada() ? 'Deshacer' : 'Descartar fila'"
			[icon]="descartada() ? 'pi pi-undo' : undefined"
			severity="secondary"
			[text]="true"
			size="small"
			[disabled]="ocupado()"
			[pt]="ptBoton()"
			(click)="alternar()"
		/>
	`,
	styles: `
		:host {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 0.5rem;
		}

		.sin-candidatos {
			flex-basis: 100%;
			font-size: 0.875rem;
		}
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ImportacionAccionesFilaComponent {
	readonly fila = input.required<FilaVista>();
	readonly ocupado = input(false);

	readonly resolver = output<number>();
	readonly descartar = output<void>();
	readonly restaurar = output<void>();

	protected readonly descartada = computed(() => this.fila().estado === 'DESCARTADA');
	protected readonly ptSelector = computed<EduPassThrough>(() => ({
		root: { 'aria-label': `Elegir el alumno de la fila ${this.fila().numero}` },
	}));
	protected readonly ptBoton = computed<EduPassThrough>(() => ({
		root: {
			'aria-label': this.descartada()
				? `Deshacer el descarte de la fila ${this.fila().numero}`
				: `Descartar fila ${this.fila().numero}`,
		},
	}));

	protected alternar(): void {
		if (this.descartada()) this.restaurar.emit();
		else this.descartar.emit();
	}
}
