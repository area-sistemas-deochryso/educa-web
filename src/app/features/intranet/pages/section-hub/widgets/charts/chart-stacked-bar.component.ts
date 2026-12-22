import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { describeData, totalOf, withShares, type ChartDatum } from './charts.logic';

/** Barra horizontal segmentada con leyenda. Ver cabecera de `charts/index.ts` para los inputs. */
@Component({
	selector: 'app-chart-stacked-bar',
	standalone: true,
	template: `
		<div class="stacked">
			<div class="stacked__bar" role="img" [attr.aria-label]="ariaLabel()">
				@for (item of shares(); track item.label) {
					@if (item.value > 0) {
						<span class="stacked__seg animate tone--{{ item.tone }}" [style.flex-grow]="item.value" [title]="item.label + ': ' + item.value + ' (' + item.percent + '%)'">
							@if (item.percent >= 14) {
								<span class="stacked__text">{{ item.value }}</span>
							}
						</span>
					}
				}
			</div>
			<ul class="legend">
				@for (item of shares(); track item.label) {
					<li class="legend__item tone--{{ item.tone }}">
						<span class="legend__swatch" aria-hidden="true"></span>
						<span class="legend__label">{{ item.label }}</span>
						<span class="legend__value">{{ item.value }}</span>
						<span class="stacked__percent">{{ item.percent }}%</span>
					</li>
				}
			</ul>
		</div>
	`,
	styleUrl: './chart-stacked-bar.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChartStackedBarComponent {
	readonly segments = input.required<readonly ChartDatum[]>();
	/** Titulo para el resumen accesible (aria-label). */
	readonly ariaTitle = input('Distribución');

	protected readonly shares = computed(() => withShares(this.segments()));
	protected readonly ariaLabel = computed(() => `${describeData(this.ariaTitle(), this.segments())} Total ${totalOf(this.segments())}.`);
}
