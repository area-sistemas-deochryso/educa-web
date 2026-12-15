import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/**
 * Navegador de periodo (mes/día): «‹  marzo de 2026  ›». Solo presenta y emite; el cambio de periodo
 * lo decide la página. Los botones llevan nombre accesible propio (`prevLabel`/`nextLabel`) y miden ≥ 44 px.
 */
@Component({
	selector: 'edu-period-nav',
	standalone: true,
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<div class="edu-period-nav" role="group" [attr.aria-label]="groupLabel()">
			<button
				type="button"
				class="edu-period-nav__btn"
				[attr.aria-label]="prevLabel()"
				[disabled]="prevDisabled()"
				(click)="prev.emit()"
			>
				<i class="pi pi-chevron-left" aria-hidden="true"></i>
			</button>
			<span class="edu-period-nav__label" aria-live="polite">{{ label() }}</span>
			<button
				type="button"
				class="edu-period-nav__btn"
				[attr.aria-label]="nextLabel()"
				[disabled]="nextDisabled()"
				(click)="next.emit()"
			>
				<i class="pi pi-chevron-right" aria-hidden="true"></i>
			</button>
		</div>
	`,
	styleUrl: './edu-period-nav.scss',
})
export class EduPeriodNav {
	/** Texto del periodo ya formateado por la página («marzo de 2026»). */
	readonly label = input.required<string>();
	readonly prevLabel = input('Periodo anterior');
	readonly nextLabel = input('Periodo siguiente');
	readonly groupLabel = input('Cambiar de periodo');
	readonly prevDisabled = input(false);
	readonly nextDisabled = input(false);
	readonly prev = output<void>();
	readonly next = output<void>();
}
