import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import type { CursoHubRol } from '../../helpers/curso-hub-link.helpers';

export interface CursoHubTab {
	/** Segmento de la ruta hija, relativo al shell (ej. `contenido`). */
	path: string;
	label: string;
	icon: string;
	/** Roles que ya tienen esta pestaña implementada (una ruta hija existe solo para ellos). */
	roles: readonly CursoHubRol[];
}

/** Pestañas del hub. Salón va al final: es la única del par (no cambia al cambiar de franja). */
export const CURSO_HUB_TABS: readonly CursoHubTab[] = [
	{ path: 'contenido', label: 'Contenido', icon: 'pi pi-book', roles: ['profesor', 'estudiante'] },
	{ path: 'calificaciones', label: 'Calificaciones', icon: 'pi pi-chart-bar', roles: ['profesor', 'estudiante'] },
	{ path: 'asistencia', label: 'Asistencia', icon: 'pi pi-check-square', roles: ['profesor', 'estudiante'] },
	{ path: 'salon', label: 'Salón', icon: 'pi pi-building', roles: ['profesor', 'estudiante'] },
];

/** Pestañas visibles para un rol. */
export function cursoHubTabsFor(rol: CursoHubRol): readonly CursoHubTab[] {
	return CURSO_HUB_TABS.filter((tab) => tab.roles.includes(rol));
}

/**
 * Barra de pestañas del hub de curso. Cada pestaña es una ruta hija con URL
 * propia: navega con reemplazo de URL (no apila historial) y conserva el query
 * (`horarioId`) para que cambiar de pestaña no cambie de franja.
 */
@Component({
	selector: 'app-curso-hub-tabs',
	standalone: true,
	imports: [RouterLink, RouterLinkActive],
	changeDetection: ChangeDetectionStrategy.OnPush,
	styles: `
		/* Pegajosas bajo el header sticky de la intranet (--intranet-header-height la publica el layout).
		   z-index por debajo del header (100) y fondo opaco para que el contenido no se vea detrás. */
		:host {
			display: block;
			position: sticky;
			top: var(--intranet-header-height, 0px);
			z-index: 90;
			background: var(--intranet-background-color, var(--surface-ground));
		}
		.hub-tabs {
			display: flex;
			gap: 0.25rem;
			padding: 0 1rem;
			border-bottom: 1px solid var(--surface-200);
			overflow-x: auto;
				/* Sin barra nativa; overflow-y: hidden evita el scroll vertical fantasma que causaba el
				   margin-bottom: -1px de cada pestaña. */
				overflow-y: hidden;
				scrollbar-width: none;
		}
		.hub-tab {
			position: relative;
			display: inline-flex;
			align-items: center;
			gap: 0.5rem;
			padding: 0.75rem 1rem;
			font-weight: 600;
			font-size: 0.875rem;
			color: var(--text-color-secondary);
			text-decoration: none;
			white-space: nowrap;
			border-bottom: 2px solid transparent;
			margin-bottom: -1px;
		}
		.hub-tabs::-webkit-scrollbar {
				display: none;
			}
			/* En pantallas angostas el degradado de la derecha avisa que hay más pestañas fuera de vista. */
			@media (max-width: 640px) {
				.hub-tabs {
					mask-image: linear-gradient(to right, #000 calc(100% - 2rem), transparent);
				}
			}
			.hub-tab:hover {
			color: var(--text-color);
		}
		.hub-tab.is-active {
			color: var(--primary-accent);
			border-bottom-color: var(--primary-accent);
		}
		.hub-tab__count {
			min-width: 1.375rem;
			padding: 0.0625rem 0.4rem;
			border-radius: 999px;
			font-size: 0.75rem;
			font-weight: 700;
			text-align: center;
			font-variant-numeric: tabular-nums;
			background: var(--eduui-brand-primary-soft-bg);
			color: var(--eduui-brand-primary-soft-fg);
		}
		.hub-tabs--brand {
			padding: 0;
		}
		:host:has(.hub-tabs--brand) {
			background: var(--surface-ground);
		}
		.hub-tabs--brand .hub-tab {
			min-height: 3rem;
			color: var(--text-color);
		}
		.hub-tabs--brand .hub-tab.is-active {
			color: var(--eduui-brand-success-text);
			border-bottom-color: var(--eduui-brand-success);
		}
		.hub-tab__sr {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip: rect(0 0 0 0);
			white-space: nowrap;
		}
		.hub-tab:focus-visible {
			outline: 2px solid var(--accent-interactive);
			outline-offset: -2px;
		}
	`,
	template: `
		<nav class="hub-tabs" [class.hub-tabs--brand]="brand()" aria-label="Secciones del curso" data-info-anchor="curso-hub-tabs">
			@for (tab of tabs(); track tab.path) {
				<a
					class="hub-tab"
					[routerLink]="tab.path"
					queryParamsHandling="merge"
					[replaceUrl]="true"
					routerLinkActive="is-active"
					ariaCurrentWhenActive="page"
				>
					@if (icons()) {
						<i [class]="tab.icon" aria-hidden="true"></i>
					}
					{{ tab.label }}
					@if (counts()[tab.path] !== null && counts()[tab.path] !== undefined) {
						<span class="hub-tab__count" aria-hidden="true">{{ counts()[tab.path] }}</span>
						<span class="hub-tab__sr">{{ counts()[tab.path] }} en {{ tab.label }}</span>
					}
				</a>
			}
		</nav>
	`,
})
export class CursoHubTabsComponent {
	readonly tabs = input<readonly CursoHubTab[]>(CURSO_HUB_TABS);
	/** Conteo por `path` de pestaña (dato del servidor); sin entrada o `null` no se muestra badge. */
	readonly counts = input<Readonly<Record<string, number | null>>>({});
	/** Acento de marca (verde) en la pestaña activa y altura de toque; `false` conserva el aspecto actual. */
	readonly brand = input(false);
	/** Íconos junto a la etiqueta; `false` deja solo el texto. */
	readonly icons = input(true);
}
