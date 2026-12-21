// #region Imports
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { UserPermissionsService } from '@core/services/permissions';

import { DomainId } from '../models/monitoreo-hub-badges.models';
import { MONITOREO_PANEL_PATH, openableTiles } from '../monitoreo-access';
import { DOMAINS, DomainTile, TileGroup } from '../monitoreo-hub.catalog';
// #endregion

const GROUP_ORDER: TileGroup[] = ['operation', 'defenses', 'data'];

function groupRank(tile: DomainTile): number {
	return tile.group ? GROUP_ORDER.indexOf(tile.group) : GROUP_ORDER.length;
}

/**
 * Selector de área en píldoras y, debajo, las subpáginas del área activa. Solo ofrece lo que el
 * usuario puede abrir. `domainId = null` es el resumen.
 * Contenido proyectado: acciones discretas a la derecha del selector.
 */
@Component({
	selector: 'app-monitoreo-nav',
	standalone: true,
	imports: [RouterLink, RouterLinkActive],
	templateUrl: './monitoreo-nav.component.html',
	styleUrl: './monitoreo-nav.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MonitoreoNavComponent {
	private readonly userPermisos = inject(UserPermissionsService);

	readonly domainId = input<DomainId | null>(null);

	// #region Navegación derivada del catálogo (SSOT)
	/** El resumen exige el permiso del panel: sin él no se ofrece. */
	readonly showSummary = computed(() => {
		this.userPermisos.loaded();
		return this.userPermisos.tienePermiso(MONITOREO_PANEL_PATH);
	});

	readonly areas = computed(() => {
		this.userPermisos.loaded();
		return DOMAINS.filter((d) => openableTiles(this.userPermisos, d.id).length > 0).map(({ id, label }) => ({
			id,
			label,
			route: `/intranet/admin/monitoreo/${id}`,
		}));
	});

	/** Solo las que este usuario puede abrir: ofrecer una que rebota es ruido y fuga de superficie. */
	readonly pages = computed<DomainTile[]>(() => {
		this.userPermisos.loaded();
		const domainId = this.domainId();
		if (!domainId) return [];
		return openableTiles(this.userPermisos, domainId).sort((a, b) => groupRank(a) - groupRank(b));
	});
	// #endregion
}
