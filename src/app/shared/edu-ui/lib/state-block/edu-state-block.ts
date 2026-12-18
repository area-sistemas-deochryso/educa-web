import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { EduButton } from '../button/edu-button';
import { EduSkeleton } from '../skeleton/edu-skeleton';
import { EduSpinner } from '../spinner/edu-spinner';

export type EduStateBlockKind = 'empty' | 'error' | 'loading';
export type EduStateBlockLoading = 'list' | 'card' | 'spinner';

/**
 * Bloque de estado para una región: vacío, cargando o error, con la misma forma en todas las pantallas.
 * No lleva `page-header` (a diferencia de los `app-empty-state` de página). `error` es `role="alert"`;
 * `empty`, `role="status"`; `loading` marca `aria-busy` y usa `edu-skeleton` o `edu-spinner`.
 */
@Component({
	selector: 'edu-state-block',
	standalone: true,
	imports: [EduButton, EduSkeleton, EduSpinner],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<div
			class="edu-state-block"
			[attr.data-kind]="kind()"
			[attr.role]="role()"
			[attr.aria-busy]="kind() === 'loading' ? 'true' : null"
		>
			@if (kind() === 'loading') {
				@switch (loadingStyle()) {
					@case ('spinner') {
						<edu-spinner />
					}
					@case ('card') {
						<edu-skeleton height="7rem" />
					}
					@default {
						<edu-skeleton height="1.25rem" />
						<edu-skeleton height="1.25rem" width="85%" />
						<edu-skeleton height="1.25rem" width="70%" />
					}
				}
				<span class="edu-state-block__title">{{ title() }}</span>
			} @else {
				@if (icon()) {
					<i class="edu-state-block__icon" [class]="icon()" aria-hidden="true"></i>
				}
				<p class="edu-state-block__title">{{ title() }}</p>
				@if (message()) {
					<p class="edu-state-block__message">{{ message() }}</p>
				}
				<div class="edu-state-block__actions">
					@if (kind() === 'error' && retryable()) {
						<edu-button label="Reintentar" icon="pi pi-refresh" severity="secondary" [outlined]="true" (click)="retry.emit()" />
					}
					<ng-content select="[actions]"></ng-content>
				</div>
			}
		</div>
	`,
	styleUrl: './edu-state-block.scss',
})
export class EduStateBlock {
	readonly kind = input.required<EduStateBlockKind>();
	readonly title = input.required<string>();
	readonly message = input<string>();
	/** Clase de ícono (p. ej. `pi pi-inbox`). */
	readonly icon = input<string>();
	readonly loadingStyle = input<EduStateBlockLoading>('list');
	/** Solo para `kind="error"`: el botón «Reintentar» la emite. */
	readonly retry = output<void>();
	/** `false` oculta «Reintentar» cuando repetir no sirve (sesión vencida, sin permiso). */
	readonly retryable = input(true);

	protected readonly role = computed(() => {
		switch (this.kind()) {
			case 'error':
				return 'alert';
			case 'empty':
				return 'status';
			default:
				return null;
		}
	});
}
