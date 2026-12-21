// #region Imports
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { UserPermissionsService } from '@core/services/permissions';

import { PERMISOS_ROLES_PATH, PERMISOS_SECTIONS, type PermisosSectionId } from './permisos.catalog';
// #endregion

/**
 * Píldoras del área Permisos: Resumen + las secciones que el usuario puede abrir.
 * Contenido proyectado: acciones discretas a la derecha.
 */
@Component({
	selector: 'app-permisos-nav',
	standalone: true,
	imports: [RouterLink],
	templateUrl: './permisos-nav.component.html',
	styleUrl: './permisos-nav.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PermisosNavComponent {
	private readonly userPermisos = inject(UserPermissionsService);

	/** `null` = el resumen. */
	readonly active = input<PermisosSectionId | null>(null);

	/** El resumen comparte el permiso de Roles (ver `intranet.routes.ts`). */
	readonly showSummary = computed(() => {
		this.userPermisos.loaded();
		return this.userPermisos.tienePermiso(PERMISOS_ROLES_PATH);
	});

	/** Solo lo que abre sin rebotar. */
	readonly sections = computed(() => {
		this.userPermisos.loaded();
		return PERMISOS_SECTIONS.filter(
			(s) => this.userPermisos.hasCapability(s.capability) && this.userPermisos.tienePermiso(s.permissionPath),
		);
	});
}
