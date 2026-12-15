import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { EduCard } from '../card/edu-card';
import { EduStatusChip } from '../status-chip/edu-status-chip';
import type { EduStatusTone } from '../status-chip/edu-status-tone';

export type EduNowCardState = 'live' | 'next' | 'done';

const STATE_CHIP: Readonly<Record<EduNowCardState, { label: string; tone: EduStatusTone }>> = {
	live: { label: 'En curso', tone: 'success' },
	next: { label: 'Próxima', tone: 'info' },
	done: { label: 'Terminada', tone: 'neutral' },
};

/**
 * Tarjeta «ahora / siguiente»: la clase en curso (o la que sigue) con su acción principal.
 * El estado se dice con texto («En curso») y no solo con borde/color. La acción principal es un `edu-button`
 * del consumidor proyectado en `[actions]`; datos extra (aula, tema) van en `[meta]`.
 */
@Component({
	selector: 'edu-now-card',
	standalone: true,
	imports: [EduCard, EduStatusChip],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<edu-card>
			<article class="edu-now-card" [class.edu-now-card--live]="state() === 'live'" [attr.data-state]="state()">
				<header class="edu-now-card__head">
					<edu-status-chip [label]="chip().label" [tone]="chip().tone" size="sm" />
					<span class="edu-now-card__time">{{ timeRange() }}</span>
				</header>
				<h3 class="edu-now-card__title">{{ title() }}</h3>
				@if (subtitle()) {
					<p class="edu-now-card__subtitle">{{ subtitle() }}</p>
				}
				<div class="edu-now-card__meta"><ng-content select="[meta]"></ng-content></div>
				<div class="edu-now-card__actions"><ng-content select="[actions]"></ng-content></div>
			</article>
		</edu-card>
	`,
	styleUrl: './edu-now-card.scss',
})
export class EduNowCard {
	readonly state = input.required<EduNowCardState>();
	readonly title = input.required<string>();
	/** Rango horario ya formateado («08:00 – 08:45»). */
	readonly timeRange = input.required<string>();
	readonly subtitle = input<string>();

	protected readonly chip = computed(() => STATE_CHIP[this.state()]);
}
