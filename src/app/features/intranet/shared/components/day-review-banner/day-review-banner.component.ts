import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { EduButton } from '@edu-ui';

import type { RevisionDiaSalon } from '@data/models';

/**
 * «Cerrar el día» del salón (`INV-AD10`). Pinta `puedeCerrar`, `motivoNoCierre` y `puedeReabrir`
 * tal como llegan: el umbral horario vive solo en el servidor.
 */
@Component({
	selector: 'app-day-review-banner',
	standalone: true,
	imports: [DatePipe, EduButton],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<div class="review" role="group" aria-label="Revisión del día" [class.review--closed]="review().cerrado">
			@if (review().cerrado) {
				<p class="review__text">
					{{ isToday() ? 'El día de hoy' : 'El día' }} está cerrado{{ review().cerradoPor ? ' por ' + review().cerradoPor : '' }}
					@if (review().cerradoEn) {
						a las {{ review().cerradoEn | date: 'HH:mm' }}
					}
					· {{ pendingText() }}
				</p>
				@if (!readOnly() && review().puedeReabrir) {
					<edu-button label="Reabrir" severity="secondary" [outlined]="true" [loading]="busy()" (click)="reopenDay.emit()" />
				}
			} @else {
				<p class="review__text">{{ pendingText() }} {{ isToday() ? 'El día sigue abierto.' : 'Este día no está cerrado.' }}</p>
				@if (!readOnly() && review().puedeCerrar) {
					<edu-button label="Cerrar el día" icon="pi pi-check-circle" [loading]="busy()" (click)="closeDay.emit()" />
				} @else if (!review().puedeCerrar && review().motivoNoCierre) {
					<p class="review__reason">{{ review().motivoNoCierre }}</p>
				}
			}
		</div>
	`,
	styles: `
		.review {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			justify-content: space-between;
			gap: 0.75rem;
			padding: 0.75rem 1rem;
			border: 1px solid var(--eduui-status-warn-border);
			border-radius: var(--eduui-radius-md);
			background: var(--eduui-status-warn-bg);
			color: var(--eduui-status-warn-fg);
		}

		.review--closed {
			border-color: var(--eduui-status-neutral-border);
			background: var(--eduui-status-neutral-bg);
			color: var(--eduui-status-neutral-fg);
		}

		// * Heredan el color del tono: el estilo global de párrafo los dejaba grises.
		.review__text,
		.review__reason {
			margin: 0;
			color: inherit;
		}

		.review__text {
			font-weight: 600;
		}
	`,
})
export class DayReviewBannerComponent {
	readonly review = input.required<RevisionDiaSalon>();
	readonly isToday = input(true);
	readonly readOnly = input(false);
	readonly busy = input(false);
	readonly closeDay = output<void>();
	readonly reopenDay = output<void>();

	protected readonly pendingText = computed(() => {
		const pending = this.review().sinRegistro;
		const today = this.isToday();
		if (pending === 0) return today ? 'Hoy todos tienen registro.' : 'Todos tienen registro.';
		const count = pending === 1 ? '1 estudiante' : `${pending} estudiantes`;
		return `${today ? 'Hoy hay' : 'Hay'} ${count} sin registro.`;
	});
}
