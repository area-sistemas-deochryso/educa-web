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
		<div class="review" role="group" aria-label="Revisión del día de hoy" [class.review--closed]="review().cerrado">
			@if (review().cerrado) {
				<p class="review__text">
					El día de hoy está cerrado{{ review().cerradoPor ? ' por ' + review().cerradoPor : '' }}
					@if (review().cerradoEn) {
						a las {{ review().cerradoEn | date: 'HH:mm' }}
					}
					· {{ pendingText() }}
				</p>
				@if (!readOnly() && review().puedeReabrir && !review().requiereObservacion) {
					<edu-button label="Reabrir" severity="secondary" [outlined]="true" [loading]="busy()" (click)="reopenDay.emit()" />
				}
			} @else {
				<p class="review__text">{{ pendingText() }} El día sigue abierto.</p>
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
	readonly readOnly = input(false);
	readonly busy = input(false);
	readonly closeDay = output<void>();
	readonly reopenDay = output<void>();

	protected readonly pendingText = computed(() => {
		const pending = this.review().sinRegistro;
		if (pending === 0) return 'Hoy todos tienen registro.';
		return pending === 1 ? 'Hoy hay 1 estudiante sin registro.' : `Hoy hay ${pending} estudiantes sin registro.`;
	});
}
