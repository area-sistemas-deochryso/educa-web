import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { progressState, type ChartTone } from './charts.logic';

/** Barra de progreso con meta; muestra valor/meta y porcentaje en texto. Inputs en `charts/index.ts`. */
@Component({
	selector: 'app-chart-progress',
	standalone: true,
	template: `
		<div class="progress tone--{{ tone() }}">
			<div class="progress__head">
				<span class="progress__label">{{ label() }}</span>
				<span class="progress__value">{{ value() }}{{ unit() }} / {{ goal() }}{{ unit() }}</span>
			</div>
			<div class="progress__track" role="img" [attr.aria-label]="ariaLabel()" [title]="state().rawPercent + '%'">
				<span class="progress__fill animate" [style.width.%]="state().percent"></span>
			</div>
			<span class="progress__pct">{{ state().reached ? 'Meta alcanzada' : state().rawPercent + '% de la meta' }}</span>
		</div>
	`,
	styleUrl: './chart-progress.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChartProgressComponent {
	readonly value = input.required<number>();
	readonly goal = input.required<number>();
	readonly label = input.required<string>();
	readonly unit = input('');
	/** Si no se indica: `success` al alcanzar la meta, `info` mientras tanto. */
	readonly toneOverride = input<ChartTone | undefined>(undefined);

	protected readonly state = computed(() => progressState(this.value(), this.goal()));
	protected readonly tone = computed<ChartTone>(() => this.toneOverride() ?? (this.state().reached ? 'success' : 'info'));
	protected readonly ariaLabel = computed(
		() => `${this.label()}: ${this.value()}${this.unit()} de ${this.goal()}${this.unit()} (${this.state().rawPercent}%).${this.state().reached ? ' Meta alcanzada.' : ''}`,
	);
}
