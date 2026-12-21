// #region Imports
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink, type Params } from '@angular/router';
// #endregion

// #region Tipos
/** `unknown` = el dato no cargó: nunca se presenta como «en orden» (INV-S07). */
export type ConclusionTone = 'ok' | 'warn' | 'critical' | 'neutral' | 'unknown';

const TONE_LABELS: Record<ConclusionTone, string> = {
	ok: 'En orden',
	warn: 'Por revisar',
	critical: 'Urgente',
	neutral: 'Información',
	unknown: 'Sin datos',
};
// #endregion

/**
 * Conclusión con la que abre una página: qué pasa y qué hacer. Presentación pura: el texto y el tono
 * los decide quien la usa (con funciones puras). El tono se ve como fondo tintado y se dice en texto
 * para lectores de pantalla.
 *
 * ```html
 * <app-conclusion-block
 *   tone="critical"
 *   eyebrow="Bandeja · hoy"
 *   conclusion="3 correos no llegaron"
 *   explanation="Revisa las direcciones con error."
 *   actionLabel="Ver fallidos"
 *   (action)="showFailed()"
 * />
 * ```
 * Con `actionLink` la acción es un enlace; sin él es un botón que emite `action`.
 * Contenido proyectado: acciones adicionales, junto a la principal.
 */
@Component({
	selector: 'app-conclusion-block',
	standalone: true,
	imports: [RouterLink],
	templateUrl: './conclusion-block.component.html',
	styleUrl: './conclusion-block.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConclusionBlockComponent {
	readonly tone = input<ConclusionTone>('neutral');
	/** Rótulo corto: sección y período («Bandeja · hoy»). */
	readonly eyebrow = input.required<string>();
	readonly conclusion = input.required<string>();
	readonly explanation = input<string | null>(null);
	readonly actionLabel = input<string | null>(null);
	readonly actionLink = input<string | null>(null);
	readonly actionQueryParams = input<Params | null>(null);
	/** Más aire alrededor (resumen de Monitoreo). */
	readonly roomy = input(false);
	readonly action = output<void>();

	protected readonly toneLabel = computed(() => TONE_LABELS[this.tone()]);
}
