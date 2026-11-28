import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, inject, input, output } from '@angular/core';
import { EduButton } from '@edu-ui';

@Component({
	selector: 'app-error-state',
	standalone: true,
	imports: [EduButton],
	template: `
		<div class="error-state" [attr.role]="announce() ? 'alert' : null">
			<i class="pi pi-exclamation-triangle error-state__icon"></i>
			<p class="error-state__message">{{ message() }}</p>
			<edu-button
				label="Reintentar"
				icon="pi pi-refresh"
				[outlined]="true"
				severity="danger"
				(onClick)="retry.emit()"
			/>
		</div>
	`,
	styles: `
		.error-state {
			display: flex;
			flex-direction: column;
			align-items: center;
			justify-content: center;
			gap: 1rem;
			padding: 2rem;
			text-align: center;

			&__icon {
				font-size: 2.5rem;
				color: var(--red-500);
			}

			&__message {
				color: var(--text-color-secondary);
				margin: 0;
				max-width: 400px;
			}
		}
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ErrorStateComponent {
	private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

	readonly message = input('Ocurrió un error al cargar los datos.');
	/** Anuncia el error al lector de pantalla (`role="alert"`). Apagado por defecto: no cambia a los usos existentes. */
	readonly announce = input(false);
	/** Lleva el foco a «Reintentar» al aparecer, para que el teclado llegue sin buscar (A2-P06). Apagado por defecto. */
	readonly focusRetry = input(false);
	readonly retry = output();

	constructor() {
		afterNextRender(() => {
			if (this.focusRetry()) this.host.nativeElement.querySelector<HTMLElement>('button')?.focus();
		});
	}
}
