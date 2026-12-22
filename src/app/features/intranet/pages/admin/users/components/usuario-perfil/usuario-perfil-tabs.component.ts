import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';

import type { UsuarioDetalle } from '../../models';

export type UsuarioPerfilTab = 'resumen' | 'datos' | 'familia';

interface PerfilTabDef {
	key: UsuarioPerfilTab;
	label: string;
	icon: string;
}

const TAB_DEFS: readonly PerfilTabDef[] = [
	{ key: 'resumen', label: 'Resumen', icon: 'pi pi-th-large' },
	{ key: 'datos', label: 'Datos', icon: 'pi pi-pencil' },
	{ key: 'familia', label: 'Familia', icon: 'pi pi-heart' },
];

/**
 * Perfil 360 de una persona: pestañas progresivas con un slot de contenido por pestaña.
 * - Alta (sin `usuario`): solo «Datos» (no hay nada que resumir todavía); con rol Estudiante, «Datos» y «Familia».
 * - Estudiante: Resumen, Datos y Familia. Otros roles: Resumen y Datos.
 *
 * Los slots son atributos del contenido proyectado: `tab-resumen`, `tab-datos`, `tab-familia`.
 * Los tres se mantienen montados (se ocultan, no se destruyen) para no perder lo que se escribe en «Datos».
 */
@Component({
	selector: 'app-usuario-perfil-tabs',
	standalone: true,
	template: `
		@if (tabs().length > 1) {
			<div class="perfil-tabs" role="tablist" aria-label="Secciones del perfil">
				@for (tab of tabs(); track tab.key) {
					<button
						type="button"
						role="tab"
						class="perfil-tab"
						[id]="'perfil-tab-' + tab.key"
						[attr.aria-selected]="current() === tab.key"
						[attr.aria-controls]="'perfil-panel-' + tab.key"
						[class.perfil-tab--active]="current() === tab.key"
						(click)="activeTab.set(tab.key)"
					>
						<i [class]="tab.icon" aria-hidden="true"></i>
						{{ tab.label }}
					</button>
				}
			</div>
		}
		<div class="perfil-panel" id="perfil-panel-resumen" role="tabpanel" aria-labelledby="perfil-tab-resumen" [class.perfil-panel--hidden]="current() !== 'resumen'">
			<ng-content select="[tab-resumen]" />
		</div>
		<div class="perfil-panel" id="perfil-panel-datos" role="tabpanel" aria-labelledby="perfil-tab-datos" [class.perfil-panel--hidden]="current() !== 'datos'">
			<ng-content select="[tab-datos]" />
		</div>
		<div class="perfil-panel" id="perfil-panel-familia" role="tabpanel" aria-labelledby="perfil-tab-familia" [class.perfil-panel--hidden]="current() !== 'familia'">
			<ng-content select="[tab-familia]" />
		</div>
	`,
	styles: `
		:host {
			display: flex;
			flex-direction: column;
			gap: 16px;
			min-width: 0;
		}

		.perfil-tabs {
			display: flex;
			gap: 4px;
			overflow-x: auto;
			border-bottom: 1px solid var(--surface-card-border);
		}

		.perfil-tab {
			display: inline-flex;
			align-items: center;
			gap: 0.4rem;
			min-height: 44px;
			padding: 0 14px;
			border: 0;
			border-bottom: 2px solid transparent;
			background: transparent;
			font: inherit;
			font-size: 0.875rem;
			font-weight: 600;
			white-space: nowrap;
			color: var(--text-color-secondary);
			cursor: pointer;
		}

		.perfil-tab:hover {
			color: var(--eduui-brand-ink);
		}

		.perfil-tab:focus-visible {
			outline: 2px solid var(--eduui-brand-primary-text);
			outline-offset: -2px;
		}

		.perfil-tab--active {
			border-bottom-color: var(--eduui-brand-primary-text);
			color: var(--eduui-brand-primary-text);
		}

		.perfil-panel--hidden {
			display: none;
		}
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsuarioPerfilTabsComponent {
	/** Persona abierta; `null` en un alta. */
	readonly usuario = input<UsuarioDetalle | null>(null);
	/** Rol elegido en un alta: con «Estudiante» aparece también «Familia» (apoderado). */
	readonly altaRol = input<string | null>(null);
	readonly activeTab = model<UsuarioPerfilTab>('datos');

	readonly tabs = computed<readonly PerfilTabDef[]>(() => {
		const usuario = this.usuario();
		if (!usuario) {
			const conFamilia = this.altaRol() === 'Estudiante';
			return TAB_DEFS.filter((t) => t.key === 'datos' || (conFamilia && t.key === 'familia'));
		}
		return TAB_DEFS.filter((t) => t.key !== 'familia' || usuario.rol === 'Estudiante');
	});

	/** La pestaña pedida si existe para esta persona; si no, «Datos». */
	readonly current = computed<UsuarioPerfilTab>(() => {
		const wanted = this.activeTab();
		return this.tabs().some((t) => t.key === wanted) ? wanted : 'datos';
	});
}
