// #region Imports
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { HubIllustration } from '../hub-themes';
// #endregion

/**
 * Ilustración vectorial inline del hero (sin imágenes externas). Dibuja con `currentColor` y opacidades,
 * así hereda el color del hero y funciona en modo claro y oscuro.
 */
@Component({
	selector: 'app-hub-illustration',
	standalone: true,
	template: `
		<svg viewBox="0 0 120 120" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
			@switch (kind()) {
				@case ('coin') {
					<circle cx="60" cy="60" r="38" fill="currentColor" fill-opacity="0.15" />
					<circle cx="60" cy="60" r="26" />
					<path d="M60 42v36M70 49c-2-3-6-4-10-4-6 0-10 3-10 7s4 6 10 7 10 3 10 7-4 7-10 7c-4 0-8-1-10-4" />
				}
				@case ('calendar') {
					<rect x="22" y="28" width="76" height="68" rx="10" fill="currentColor" fill-opacity="0.15" />
					<path d="M22 50h76M42 20v14M78 20v14" />
					<path d="M44 74l10 10 22-22" />
				}
				@case ('book') {
					<path d="M60 36c-10-8-26-10-38-6v54c12-4 28-2 38 6 10-8 26-10 38-6V30c-12-4-28-2-38 6z" fill="currentColor" fill-opacity="0.15" />
					<path d="M60 36v54" />
				}
				@case ('chat') {
					<path d="M24 32h58a8 8 0 0 1 8 8v28a8 8 0 0 1-8 8H50l-16 14V76h-10a8 8 0 0 1-8-8V40a8 8 0 0 1 8-8z" fill="currentColor" fill-opacity="0.15" />
					<path d="M38 50h38M38 62h24" />
				}
				@case ('lock') {
					<rect x="30" y="54" width="60" height="44" rx="10" fill="currentColor" fill-opacity="0.15" />
					<path d="M42 54V42a18 18 0 0 1 36 0v12" />
					<circle cx="60" cy="74" r="5" />
					<path d="M60 79v8" />
				}
				@case ('people') {
					<circle cx="60" cy="42" r="14" fill="currentColor" fill-opacity="0.15" />
					<path d="M32 94c0-16 12-26 28-26s28 10 28 26" fill="currentColor" fill-opacity="0.15" />
					<circle cx="30" cy="50" r="9" />
					<circle cx="90" cy="50" r="9" />
					<path d="M12 86c0-10 7-17 18-17M108 86c0-10-7-17-18-17" />
				}
				@case ('help') {
					<circle cx="60" cy="60" r="38" fill="currentColor" fill-opacity="0.15" />
					<path d="M48 50c0-8 6-13 13-13s13 5 13 12c0 10-13 11-13 21" />
					<circle cx="61" cy="86" r="2.5" fill="currentColor" />
				}
				@case ('chart') {
					<rect x="22" y="22" width="76" height="76" rx="10" fill="currentColor" fill-opacity="0.15" />
					<path d="M38 82V62M60 82V42M82 82V54" stroke-width="8" />
				}
				@case ('pulse') {
					<rect x="18" y="30" width="84" height="60" rx="10" fill="currentColor" fill-opacity="0.15" />
					<path d="M26 62h18l8-18 14 34 8-16h20" />
				}
				@case ('tools') {
					<circle cx="60" cy="60" r="38" fill="currentColor" fill-opacity="0.15" />
					<circle cx="60" cy="60" r="12" />
					<path d="M60 26v10M60 84v10M26 60h10M84 60h10M36 36l7 7M77 77l7 7M84 36l-7 7M43 77l-7 7" />
				}
				@default {
					<rect x="26" y="26" width="30" height="30" rx="8" fill="currentColor" fill-opacity="0.15" />
					<rect x="64" y="26" width="30" height="30" rx="8" />
					<rect x="26" y="64" width="30" height="30" rx="8" />
					<rect x="64" y="64" width="30" height="30" rx="8" fill="currentColor" fill-opacity="0.15" />
				}
			}
		</svg>
	`,
	styles: `
		:host {
			display: block;
			width: 100%;
			height: 100%;
		}

		svg {
			width: 100%;
			height: 100%;
		}
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HubIllustrationComponent {
	readonly kind = input.required<HubIllustration>();
}
