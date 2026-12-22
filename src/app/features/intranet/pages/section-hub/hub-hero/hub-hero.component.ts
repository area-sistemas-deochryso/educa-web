// #region Imports
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { DEFAULT_HUB_THEME, type HubPrimaryAction, type HubTheme } from '../hub-themes';
import { HubIllustrationComponent } from './hub-illustration.component';
// #endregion

/**
 * Cabecera de un hub: degradado por tema, eyebrow, título, texto corto, ilustración vectorial y una acción
 * principal opcional. Sin ancho máximo ni padding horizontal propio en la raíz (alineación estándar de página).
 */
@Component({
	selector: 'app-hub-hero',
	standalone: true,
	imports: [RouterLink, HubIllustrationComponent],
	templateUrl: './hub-hero.component.html',
	styleUrl: './hub-hero.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HubHeroComponent {
	readonly theme = input<HubTheme>(DEFAULT_HUB_THEME);
	readonly title = input.required<string>();
	readonly subtitle = input<string | null>(null);
	/** Texto superior pequeño (p. ej. «Pagos · disponible para ti»). */
	readonly eyebrow = input<string | null>(null);
	/** Dato secundario (p. ej. el conteo de páginas). */
	readonly meta = input<string | null>(null);
	readonly primaryAction = input<HubPrimaryAction | null>(null);

	/** Acentos como variables CSS: el SCSS arma el degradado y lo oscurece en modo oscuro. */
	protected readonly accentVars = computed(() => {
		const t = this.theme();
		return { '--hub-a1': t.accent1, '--hub-a2': t.accent2 };
	});
}
