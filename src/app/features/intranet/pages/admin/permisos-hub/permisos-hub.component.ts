// #region Imports
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { PermissionsService } from '@core/services';
import { UserPermissionsService } from '@core/services/permissions';
import { ConclusionBlockComponent, PageContainerComponent } from '@shared/components';

import { PERMISOS_SECTIONS, type PermisosSection } from './permisos.catalog';
import { PermisosNavComponent } from './permisos-nav.component';
import { buildConclusion, buildStats, type PermisosStats } from './permisos-hub.summary';
// #endregion

// #region Tipos
interface HubCard extends PermisosSection {
	metric: string | null;
}
// #endregion

/** Resumen del área Permisos: qué pasa con roles y catálogo, y la puerta a cada sección. */
@Component({
	selector: 'app-permisos-hub',
	standalone: true,
	imports: [RouterLink, PageContainerComponent, ConclusionBlockComponent, PermisosNavComponent],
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
	// #endregion

	// #region Derivados
	readonly conclusion = computed(() => buildConclusion(this.stats(), this.loading()));

	/** Solo las secciones que este usuario puede abrir (mismo criterio que la nav). */
	readonly cards = computed<HubCard[]>(() => {
		this.userPermisos.loaded();
		const stats = this.stats();
		return PERMISOS_SECTIONS.filter(
			(s) => this.userPermisos.hasCapability(s.capability) && this.userPermisos.tienePermiso(s.permissionPath),
		).map((s) => ({ ...s, metric: stats ? this.metricFor(s.id, stats) : null }));
	});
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
					this.loading.set(false);
				},
				error: () => {
					this.stats.set(null);
					this.loading.set(false);
				},
			});
	}

	private metricFor(id: PermisosSection['id'], stats: PermisosStats): string | null {
		switch (id) {
			case 'roles':
				return `${stats.roles} ${stats.roles === 1 ? 'rol' : 'roles'}`;
			case 'catalogo':
				return `${stats.capabilities} capabilities · ${stats.modulos} ${stats.modulos === 1 ? 'módulo' : 'módulos'}`;
			default:
				return null;
		}
	}
	// #endregion
}
