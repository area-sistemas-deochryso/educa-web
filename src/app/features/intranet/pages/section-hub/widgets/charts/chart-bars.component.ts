import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { buildBars, describeData, type ChartDatum } from './charts.logic';

/** Barras horizontales o verticales con etiqueta y valor visibles. Ver cabecera de `charts/index.ts`. */
@Component({
	selector: 'app-chart-bars',
	standalone: true,
	template: `
		<div class="bars bars--{{ orientation() }}" role="img" [attr.aria-label]="ariaLabel()">
			@for (bar of bars(); track bar.label) {
				<div class="bar tone--{{ bar.tone }}" [title]="bar.label + ': ' + bar.value">
					<span class="bar__label">{{ bar.label }}</span>
					<span class="bar__track">
						<span class="bar__fill animate" [style.--size]="bar.percent + '%'"></span>
					</span>
					<span class="bar__value">{{ bar.value }}</span>
				</div>
			}
		</div>
	`,
	styleUrl: './chart-bars.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChartBarsComponent {
	readonly items = input.required<readonly ChartDatum[]>();
	readonly orientation = input<'horizontal' | 'vertical'>('horizontal');
	/** Tope de la escala; por defecto el mayor valor. */
	readonly max = input<number | undefined>(undefined);
	/** Titulo para el resumen accesible (aria-label). */
	readonly ariaTitle = input('Barras');

	protected readonly bars = computed(() => buildBars(this.items(), this.max()));
	protected readonly ariaLabel = computed(() => describeData(this.ariaTitle(), this.items()));
}
