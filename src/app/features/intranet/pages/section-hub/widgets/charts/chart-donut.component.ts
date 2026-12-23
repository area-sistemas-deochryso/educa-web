import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { buildDonutArcs, describeData, totalOf, withShares, type ChartDatum } from './charts.logic';

/** Donut con leyenda (etiqueta + valor + %). Ver cabecera de `charts/index.ts` para los inputs. */
@Component({
	selector: 'app-chart-donut',
	standalone: true,
	template: `
		<div class="donut">
			<svg class="donut__svg" viewBox="0 0 44 44" role="img" [attr.aria-label]="ariaLabel()">
				<circle class="donut__track" cx="22" cy="22" r="16" fill="none" stroke-width="6" />
				<g transform="rotate(-90 22 22)">
					<g class="animate">
					@for (arc of arcs(); track arc.label) {
						<circle
							class="donut__arc tone--{{ arc.tone }}"
							cx="22"
							cy="22"
							r="16"
							fill="none"
							stroke-width="6"
							pathLength="100"
							[attr.stroke-dasharray]="arc.dasharray"
							[attr.stroke-dashoffset]="arc.dashoffset"
						>
							<title>{{ arc.label }}: {{ arc.value }} ({{ arc.percent }}%)</title>
						</circle>
					}
					</g>
				</g>
				@if (centerValue() !== '') {
					<text class="donut__value" x="22" y="23" text-anchor="middle">{{ centerValue() }}</text>
				}
				@if (centerLabel() !== '') {
					<text class="donut__caption" x="22" y="29" text-anchor="middle">{{ centerLabel() }}</text>
				}
			</svg>
			<ul class="legend">
				@for (item of shares(); track item.label) {
					<li class="legend__item tone--{{ item.tone }}">
						<span class="legend__swatch" aria-hidden="true"></span>
						<span class="legend__label">{{ item.label }}</span>
						<span class="legend__value">{{ item.value }}</span>
						<span class="donut__percent">{{ item.percent }}%</span>
					</li>
				}
			</ul>
		</div>
	`,
	styleUrl: './chart-donut.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChartDonutComponent {
	readonly segments = input.required<readonly ChartDatum[]>();
	readonly centerLabel = input('');
	readonly centerValue = input('');
	/** Titulo para el resumen accesible (aria-label). */
	readonly ariaTitle = input('Distribución');

	protected readonly arcs = computed(() => buildDonutArcs(this.segments()));
	protected readonly shares = computed(() => withShares(this.segments()));
	protected readonly ariaLabel = computed(() => {
		const total = totalOf(this.segments());
		const center = this.centerValue() !== '' ? ` ${this.centerLabel()} ${this.centerValue()}.` : '';
		return `${describeData(this.ariaTitle(), this.segments())} Total ${total}.${center}`;
	});
}
