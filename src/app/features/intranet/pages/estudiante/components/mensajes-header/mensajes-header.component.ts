// #region Imports
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { EduStatusChip } from '@edu-ui';
// #endregion

// #region Implementation
/** Cabecera común de «Anuncios» y «Mensajería» del estudiante: dos rutas presentadas como una sola sección. */
@Component({
	selector: 'app-mensajes-header',
	standalone: true,
	imports: [RouterLink, RouterLinkActive, EduStatusChip],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<header class="cabecera">
			<div>
				<h1>Mensajes</h1>
				<p>Lo que publican tus profesores y tus conversaciones.</p>
			</div>
			<nav class="secciones" aria-label="Sección">
				<a
					routerLink="/intranet/estudiante/foro"
					routerLinkActive="activa"
					ariaCurrentWhenActive="page"
					data-info-anchor="estudiante-mensajes-anuncios"
					>Anuncios</a
				>
				<a
					routerLink="/intranet/estudiante/mensajeria"
					routerLinkActive="activa"
					ariaCurrentWhenActive="page"
					data-info-anchor="estudiante-mensajes-mensajeria"
				>
					Mensajería
					@if (noLeidos() > 0) {
						<edu-status-chip tone="danger" size="sm" [label]="noLeidos() + ' sin leer'" />
					}
				</a>
			</nav>
		</header>
	`,
	styles: `
		.cabecera {
			display: flex;
			flex-wrap: wrap;
			justify-content: space-between;
			align-items: center;
			gap: 0.75rem;
		}
		h1 {
			margin: 0;
			font-size: 1.5rem;
			color: var(--text-color);
		}
		p {
			margin: 0.25rem 0 0;
			color: var(--text-color-secondary);
		}
		.secciones {
			display: flex;
			flex-wrap: wrap;
			gap: 0.25rem;
			padding: 0.25rem;
			border: 1px solid var(--surface-border);
			border-radius: 10px;
		}
		.secciones a {
			display: inline-flex;
			align-items: center;
			gap: 0.5rem;
			min-height: 44px;
			padding: 0 1rem;
			border-radius: 8px;
			color: var(--text-color);
			text-decoration: none;
			font-weight: 600;
		}
		.secciones a.activa {
			background: var(--surface-card);
			box-shadow: 0 0 0 2px var(--text-color) inset;
		}
	`,
})
export class MensajesHeaderComponent {
	readonly noLeidos = input(0);
}
// #endregion
