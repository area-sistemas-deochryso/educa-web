import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { EduStatusTone } from '../status-chip/edu-status-tone';

export interface EduStackedBarSegment {
	readonly label: string;
	/** Conteo ya calculado por el servidor. El componente solo reparte el ancho. */
	readonly value: number;
	readonly tone: EduStatusTone;
}

/**
 * Barra apilada de estados. El ancho de cada segmento es su proporción del total (maquetación);
 * no se calcula ningún porcentaje de dominio. `role="img"` con descripción compuesta para lectores
 * de pantalla; la leyenda visible repite etiqueta y número, así que no depende del color.
 */
@Component({
	selector: 'edu-stacked-bar',
	standalone: true,
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<div class="edu-stacked-bar" role="img" [attr.aria-label]="description()">
			<div class="edu-stacked-bar__track" [class.edu-stacked-bar__track--empty]="total() === 0">
				@for (segment of visibleSegments(); track segment.label) {
					<span
						class="edu-stacked-bar__segment"
						[attr.data-tone]="segment.tone"
						[style.flex-grow]="segment.value"
					></span>
				}
			</div>
			@if (showLegend()) {
				<ul class="edu-stacked-bar__legend" aria-hidden="true">
					@for (segment of segments(); track segment.label) {
						<li class="edu-stacked-bar__legend-item">
							<span class="edu-stacked-bar__dot" [attr.data-tone]="segment.tone"></span>
							{{ segment.label }} {{ segment.value }}
						</li>
					}
				</ul>
			}
		</div>
	`,
	styleUrl: './edu-stacked-bar.scss',
})
export class EduStackedBar {
	readonly segments = input.required<readonly EduStackedBarSegment[]>();
	/** Prefijo del nombre accesible, p. ej. «Asistencia de marzo». */
	readonly ariaLabel = input.required<string>();
	readonly showLegend = input(true);

	protected readonly total = computed(() => this.segments().reduce((sum, s) => sum + Math.max(0, s.value), 0));
	protected readonly visibleSegments = computed(() => this.segments().filter((s) => s.value > 0));
	protected readonly description = computed(() => {
		const parts = this.segments().map((s) => `${s.label} ${s.value}`);
		return parts.length > 0 ? `${this.ariaLabel()}: ${parts.join(', ')}` : this.ariaLabel();
	});
}
