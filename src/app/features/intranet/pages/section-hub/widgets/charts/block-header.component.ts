import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { BlockIllustrationComponent, type BlockIllustrationKind } from './block-illustration.component';

/** Cabecera de bloque: ilustracion del area + titulo + subtitulo opcional + enlace "Ver todo". Inputs en `charts/index.ts`. */
@Component({
	selector: 'app-block-header',
	standalone: true,
	imports: [BlockIllustrationComponent, RouterLink],
	template: `
		<header class="block-header">
			<span class="block-header__art"><app-block-illustration [kind]="kind()" /></span>
			<div class="block-header__text">
				<h2 class="block-header__title" [id]="headingId()">{{ title() }}</h2>
				@if (subtitle()) {
					<p class="block-header__subtitle">{{ subtitle() }}</p>
				}
			</div>
			<a class="block-header__link" [routerLink]="route()">
				{{ linkLabel() }}
				<i class="pi pi-arrow-right" aria-hidden="true"></i>
				<span class="sr-only"> de {{ title() }}</span>
			</a>
		</header>
	`,
	styleUrl: './block-header.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BlockHeaderComponent {
	readonly kind = input.required<BlockIllustrationKind>();
	readonly title = input.required<string>();
	readonly route = input.required<string>();
	readonly subtitle = input('');
	readonly linkLabel = input('Ver todo');
	/** `id` del h2 (para `aria-labelledby` de la seccion). */
	readonly headingId = input('');
}
