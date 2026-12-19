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
				<p>Lo que publican tus profesores y tus conversaciones con ellos.</p>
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
			align-items: flex-end;
			gap: 1rem;
		}
		h1 {
			margin: 0;
			font-size: 2.25rem;
			line-height: 1.15;
			font-weight: 700;
			letter-spacing: -0.02em;
			color: var(--text-color);
		}
		p {
			margin: 0.5rem 0 0;
			font-size: 1rem;
			color: var(--text-color-secondary);
		}
		.secciones {
			display: inline-flex;
			flex-wrap: wrap;
			gap: 0.25rem;
			padding: 0.25rem;
			border-radius: 14px;
			background: var(--eduui-surface-100);
		}
		.secciones a {
			display: inline-flex;
			align-items: center;
			justify-content: center;
			gap: 0.5rem;
			min-height: 44px;
			min-width: 8.5rem;
			padding: 0 1.25rem;
			border-radius: 11px;
			color: var(--text-color-secondary);
			text-decoration: none;
			font-size: 0.9375rem;
			font-weight: 600;

			&:focus-visible {
				outline: var(--eduui-focus-ring-width, 3px) solid var(--eduui-focus-ring-color);
				outline-offset: 2px;
			}
		}
		.secciones a.activa {
			background: var(--surface-card);
			color: var(--text-color);
			box-shadow: 0 1px 3px rgb(0 0 0 / 0.18);
		}
	`,
})
export class MensajesHeaderComponent {
	readonly noLeidos = input(0);
}
// #endregion
