import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export interface DetailRow {
	label: string;
	value: string | number | null | undefined;
}

/**
 * Contenido de una tarjeta de detalle: título, filas clave/valor separadas por línea y botones.
 * No pinta la tarjeta (la pone `app-list-detail`; fuera de él, envolver en `.page-card`).
 *
 * Contenido proyectado: `[actions]` para los botones; el resto va entre las filas y los botones.
 */
@Component({
	selector: 'app-detail-panel',
	standalone: true,
	template: `
		<h2 class="detail-panel__title">{{ title() }}</h2>
		@if (rows().length > 0) {
			<dl class="detail-panel__rows">
				@for (row of rows(); track row.label) {
					<div class="detail-panel__row">
						<dt>{{ row.label }}</dt>
						<dd>{{ row.value ?? '—' }}</dd>
					</div>
				}
			</dl>
		}
		<ng-content />
		<div class="detail-panel__actions">
			<ng-content select="[actions]" />
		</div>
	`,
	styles: `
		:host {
			display: flex;
			flex-direction: column;
			gap: 12px;
			min-width: 0;
			color: var(--eduui-brand-ink);
			overflow-wrap: anywhere;
		}

		.detail-panel__title {
			margin: 0;
			font-size: 1.125rem;
			font-weight: 700;
		}

		.detail-panel__rows {
			display: flex;
			flex-direction: column;
			gap: 12px;
			margin: 0;
		}

		.detail-panel__row {
			display: flex;
			flex-wrap: wrap;
			align-items: baseline;
			gap: 8px;
			padding-bottom: 8px;
			border-bottom: 1px solid var(--surface-card-border);
		}

		dt {
			width: 130px;
			font-size: 0.75rem;
			font-weight: 600;
			color: var(--text-color-secondary);
		}

		dd {
			flex: 1 1 10rem;
			margin: 0;
			font-size: 0.8125rem;
		}

		.detail-panel__actions {
			display: flex;
			flex-wrap: wrap;
			align-items: center;
			gap: 8px;
		}

		.detail-panel__actions:empty {
			display: none;
		}
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DetailPanelComponent {
	readonly title = input.required<string>();
	readonly rows = input<DetailRow[]>([]);
}
