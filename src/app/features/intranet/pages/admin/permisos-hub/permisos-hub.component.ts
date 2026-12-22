// #region Imports
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { PermissionsService } from '@core/services';
import { UserPermissionsService } from '@core/services/permissions';
import { ConclusionBlockComponent, PageContainerComponent } from '@shared/components';

import { HubHeroComponent } from '../../section-hub/hub-hero/hub-hero.component';
import { HubSiblingsNavComponent } from '../../section-hub/hub-siblings-nav.component';
import { type HubPrimaryAction, resolveHubTheme } from '../../section-hub/hub-themes';
import { PERMISOS_SECTIONS, type PermisosSection } from './permisos.catalog';
import { PermisosNavComponent } from './permisos-nav.component';
import { buildConclusion, buildStats, type PermisosStats } from './permisos-hub.summary';
import { buildPermisosMatrix, type PermisosMatrix } from './permisos-matrix';
// #endregion

/** Resumen del área Permisos: matriz «¿quién puede qué?» (rol x módulo) y la puerta a cada sección. */
@Component({
	selector: 'app-permisos-hub',
	standalone: true,
	imports: [NgTemplateOutlet, RouterLink, PageContainerComponent, ConclusionBlockComponent, PermisosNavComponent, HubSiblingsNavComponent, HubHeroComponent],
	templateUrl: './permisos-hub.component.html',
	styleUrl: './permisos-hub.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PermisosHubComponent {
	// #region Dependencias
	private readonly api = inject(PermissionsService);
	private readonly userPermisos = inject(UserPermissionsService);
	private readonly destroyRef = inject(DestroyRef);
	// #endregion

	// #region Estado
	readonly loading = signal(true);
	private readonly stats = signal<PermisosStats | null>(null);
	readonly matrix = signal<PermisosMatrix | null>(null);
	// #endregion

	// #region Derivados
	protected readonly theme = resolveHubTheme('administrador', 'Permisos');

	readonly conclusion = computed(() => buildConclusion(this.stats(), this.loading()));

	/** Solo las secciones que este usuario puede abrir (mismo criterio que la nav). */
	readonly links = computed<readonly PermisosSection[]>(() => {
		this.userPermisos.loaded();
		return PERMISOS_SECTIONS.filter(
			(s) => this.userPermisos.hasCapability(s.capability) && this.userPermisos.tienePermiso(s.permissionPath),
		);
	});

	/** Acción principal del hero: «Por Rol», solo si el usuario puede abrir Roles. */
	readonly primaryAction = computed<HubPrimaryAction | null>(() => {
		const roles = this.links().find((s) => s.id === 'roles');
		return roles ? { label: 'Por Rol', route: '/intranet/admin/permisos/roles' } : null;
	});

	/** Las celdas de la matriz solo enlazan si el usuario puede abrir Roles. */
	readonly canOpenRoles = computed(() => this.links().some((s) => s.id === 'roles'));
	// #endregion

	constructor() {
		this.load();
	}

	// #region Acciones
	refresh(): void {
		this.load();
	}
	// #endregion

	// #region Privados
	private load(): void {
		this.loading.set(true);
		forkJoin({ catalog: this.api.getCapabilityCatalog(), matrix: this.api.getRolCapabilityMatrix() })
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: ({ catalog, matrix }) => {
					this.stats.set(buildStats(catalog, matrix));
					this.matrix.set(buildPermisosMatrix(catalog, matrix));
					this.loading.set(false);
				},
				error: () => {
					this.stats.set(null);
					this.matrix.set(null);
					this.loading.set(false);
				},
			});
	}
	// #endregion
}
