import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { TONE_LABEL, gaugeRatio, gaugeTone, type GaugeDirection, type GaugeThresholds } from './charts.logic';

/** Medidor semicircular con umbrales ok/warn/danger; muestra valor y estado en texto. Inputs en `charts/index.ts`. */
@Component({
	selector: 'app-chart-gauge',
	standalone: true,
	template: `
		<figure class="gauge tone--{{ tone() }}">
			<svg class="gauge__svg" viewBox="0 0 120 72" role="img" [attr.aria-label]="ariaLabel()">
				<path class="gauge__track" d="M10 62 A50 50 0 0 1 110 62" fill="none" stroke-width="12" stroke-linecap="round" pathLength="100" />
				<path
					class="gauge__fill animate"
					d="M10 62 A50 50 0 0 1 110 62"
					fill="none"
					stroke-width="12"
					stroke-linecap="round"
					pathLength="100"
					[attr.stroke-dasharray]="ratio() + ' 100'"
				>
					<title>{{ label() }}: {{ value() }}{{ unit() }}</title>
				</path>
				<text class="gauge__value" x="60" y="52" text-anchor="middle">{{ value() }}{{ unit() }}</text>
				<text class="gauge__min" x="10" y="71" text-anchor="middle">{{ min() }}</text>
				<text class="gauge__max" x="110" y="71" text-anchor="middle">{{ max() }}</text>
			</svg>
			<figcaption class="gauge__caption">
				<span class="gauge__label">{{ label() }}</span>
				<span class="gauge__state">{{ stateLabel() }}</span>
			</figcaption>
		</figure>
	`,
	styleUrl: './chart-gauge.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChartGaugeComponent {
	readonly value = input.required<number>();
	readonly label = input.required<string>();
	readonly min = input(0);
	readonly max = input(100);
	readonly unit = input('%');
	/** Umbrales de cambio de estado (en las mismas unidades que `value`). */
	readonly thresholds = input<GaugeThresholds>({ warn: 80, danger: 60 });
	/** `higher-better`: valores bajos son malos (asistencia); `lower-better`: valores altos son malos (errores). */
	readonly direction = input<GaugeDirection>('higher-better');

	protected readonly ratio = computed(() => gaugeRatio(this.value(), this.min(), this.max()));
	protected readonly tone = computed(() => gaugeTone(this.value(), this.thresholds(), this.direction()));
	protected readonly stateLabel = computed(() => TONE_LABEL[this.tone()]);
	protected readonly ariaLabel = computed(() => `${this.label()}: ${this.value()}${this.unit()} (de ${this.min()} a ${this.max()}). Estado: ${this.stateLabel()}.`);
}
