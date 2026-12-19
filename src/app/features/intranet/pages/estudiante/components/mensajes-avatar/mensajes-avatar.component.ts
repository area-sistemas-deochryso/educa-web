// #region Imports
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { ThemeService } from '@core/services/theme';
import { CURSO_TEXT_COLOR, cursoColorFor } from '@intranet-shared/config/curso-colors';
// #endregion

// #region Implementation
/** Avatar circular con las iniciales del nombre. Con `cursoId` toma el color del curso; sin él, el primario. */
@Component({
	selector: 'app-mensajes-avatar',
	standalone: true,
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `<span
		class="avatar"
		aria-hidden="true"
		[class.avatar--lg]="size() === 'lg'"
		[style.background-color]="color()"
		[style.color]="color() ? textColor : null"
		>{{ iniciales() }}</span
	>`,
	styles: `
		:host {
			display: inline-flex;
			flex: none;
		}
		.avatar {
			display: inline-flex;
			align-items: center;
			justify-content: center;
			width: 2.75rem;
			height: 2.75rem;
			border-radius: 50%;
			background: var(--eduui-primary-strong-color);
			color: var(--eduui-primary-contrast-color);
			font-size: 0.9375rem;
			font-weight: 700;
			user-select: none;
		}
		.avatar--lg {
			width: 3rem;
			height: 3rem;
		}
	`,
})
export class MensajesAvatarComponent {
	private readonly theme = inject(ThemeService);

	readonly nombre = input.required<string>();
	readonly cursoId = input<number | null | undefined>(null);
	readonly size = input<'md' | 'lg'>('md');

	readonly textColor = CURSO_TEXT_COLOR;
	readonly color = computed(() => {
		const id = this.cursoId();
		return id == null ? null : cursoColorFor(id, this.theme.isDarkMode());
	});
	readonly iniciales = computed(() => {
		const partes = this.nombre()
			.replace(/^(Prof\.?|Profa\.?|Foro:?)\s+/i, '')
			.split(/\s+/)
			.filter(Boolean);
		const letras = partes.length > 1 ? partes[0][0] + partes[partes.length - 1][0] : (partes[0] ?? '?').slice(0, 2);
		return letras.toUpperCase();
	});
}
// #endregion
