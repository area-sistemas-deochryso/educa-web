import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type BlockIllustrationKind = 'pagos' | 'asistencia' | 'ayuda' | 'monitoreo' | 'diagnostico' | 'permisos' | 'comunicacion' | 'academico' | 'personas';

/** Ilustracion SVG pequena por area (mismo estilo que `HubIllustrationComponent`); dibuja con `currentColor`. */
@Component({
	selector: 'app-block-illustration',
	standalone: true,
	template: `
		<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
			@switch (kind()) {
				@case ('pagos') {
					<rect x="8" y="18" width="42" height="32" rx="6" fill="currentColor" fill-opacity="0.15" />
					<path d="M8 26h42M40 36h10" />
					<circle cx="46" cy="22" r="11" fill="var(--surface-card)" />
					<path d="M46 17v10M49 19.5c-1-1.2-5-1.6-5 .8 0 3 5 1.6 5 4.2 0 2.4-4 2.2-5 .6" stroke-width="2" />
				}
				@case ('asistencia') {
					<rect x="10" y="14" width="44" height="40" rx="7" fill="currentColor" fill-opacity="0.15" />
					<path d="M10 26h44M22 9v10M42 9v10" />
					<path d="M23 40l7 7 12-13" />
				}
				@case ('ayuda') {
					<path d="M12 12h40a6 6 0 0 1 6 6v20a6 6 0 0 1-6 6H34l-12 10V44h-10a6 6 0 0 1-6-6V18a6 6 0 0 1 6-6z" transform="translate(-3 0)" fill="currentColor" fill-opacity="0.15" />
					<path d="M25 24c0-4 3-6 7-6s7 2 7 6c0 5-7 5-7 10" />
					<circle cx="32" cy="38.5" r="1.4" fill="currentColor" />
				}
				@case ('monitoreo') {
					<rect x="6" y="14" width="52" height="36" rx="7" fill="currentColor" fill-opacity="0.15" />
					<path d="M11 33h10l5-11 8 22 5-11h14" />
				}
				@case ('diagnostico') {
					<rect x="10" y="10" width="44" height="18" rx="5" fill="currentColor" fill-opacity="0.15" />
					<rect x="10" y="34" width="44" height="18" rx="5" />
					<path d="M18 19h.01M18 43h.01" stroke-width="4" />
					<path d="M44 46.5s-5-2.8-5-6a3 3 0 0 1 5-2 3 3 0 0 1 5 2c0 3.2-5 6-5 6z" fill="currentColor" fill-opacity="0.35" stroke-width="2" />
				}
				@case ('permisos') {
					<path d="M32 7l20 7v15c0 13-9 22-20 27C21 51 12 42 12 29V14l20-7z" fill="currentColor" fill-opacity="0.15" />
					<rect x="23" y="29" width="18" height="14" rx="3" />
					<path d="M26.5 29v-4a5.5 5.5 0 0 1 11 0v4" />
				}
				@case ('personas') {
					<circle cx="32" cy="22" r="9" fill="currentColor" fill-opacity="0.15" />
					<path d="M14 52c0-11 8-18 18-18s18 7 18 18" fill="currentColor" fill-opacity="0.15" />
					<circle cx="15" cy="27" r="6" />
					<circle cx="49" cy="27" r="6" />
					<path d="M5 48c0-7 4-12 10-12M59 48c0-7-4-12-10-12" />
				}
				@case ('comunicacion') {
					<path d="M10 26v12h8l22 12V14L18 26h-8z" fill="currentColor" fill-opacity="0.15" />
					<path d="M18 38l3 12h7l-3-10" />
					<path d="M47 24c3 2.5 3 13.5 0 16M52 18c6 5 6 23 0 28" />
				}
				@default {
					<path d="M32 12L5 25l27 13 27-13-27-13z" fill="currentColor" fill-opacity="0.15" />
					<path d="M15 31v13c0 4 8 8 17 8s17-4 17-8V31" />
					<path d="M59 25v15" />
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
export class BlockIllustrationComponent {
	readonly kind = input.required<BlockIllustrationKind>();
}
