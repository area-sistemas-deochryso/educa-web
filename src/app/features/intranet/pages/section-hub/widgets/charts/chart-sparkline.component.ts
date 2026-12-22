import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { buildSparkline, type ChartTone } from './charts.logic';

const WIDTH = 120;
const HEIGHT = 36;

/** Linea/area pequena sobre una serie numerica con el ultimo valor destacado. Inputs en `charts/index.ts`. */
@Component({
	selector: 'app-chart-sparkline',
	standalone: true,
	template: `
		<div class="spark tone--{{ tone() }}">
			<div class="spark__head">
				<span class="spark__label">{{ label() }}</span>
				@if (lastValue() !== null) {
					<span class="spark__last">{{ lastValue() }}{{ unit() }}</span>
				}
			</div>
			<svg class="spark__svg" [attr.viewBox]="'0 0 ' + width + ' ' + height" role="img" [attr.aria-label]="ariaLabel()">
				@if (geometry().last; as last) {
					<path class="spark__area" [attr.d]="geometry().area" />
					<path class="spark__line animate" [attr.d]="geometry().line" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
					<circle class="spark__dot" [attr.cx]="last.x" [attr.cy]="last.y" r="3.5">
						<title>Último valor: {{ lastValue() }}{{ unit() }}</title>
					</circle>
				} @else {
					<line class="spark__empty" x1="4" y1="18" x2="116" y2="18" stroke-dasharray="3 4" stroke-width="2" />
				}
			</svg>
		</div>
	`,
	styleUrl: './chart-sparkline.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChartSparklineComponent {
	readonly series = input.required<readonly number[]>();
	readonly label = input.required<string>();
	readonly tone = input<ChartTone>('info');
	readonly unit = input('');

	protected readonly width = WIDTH;
	protected readonly height = HEIGHT;
	protected readonly geometry = computed(() => buildSparkline(this.series(), WIDTH, HEIGHT));
	protected readonly lastValue = computed(() => {
		const values = this.series();
		return values.length === 0 ? null : values[values.length - 1];
	});
	protected readonly ariaLabel = computed(() => {
		const values = this.series();
		if (values.length === 0) return `${this.label()}: sin datos.`;
		return `${this.label()}: ${values.length} puntos, de ${values[0]} a ${values[values.length - 1]}${this.unit()}, mínimo ${Math.min(...values)}, máximo ${Math.max(...values)}.`;
	});
}
