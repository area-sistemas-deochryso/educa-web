import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { ConclusionBlockComponent, PageContainerComponent } from '@shared/components';

import { PermisosNavComponent } from '../permisos-hub';
import { VistasComponent } from '../vistas';
import { VistasFacade } from '../vistas/services';

/** Catálogo de capabilities: página propia dentro del área Permisos (antes pestaña de Roles). */
@Component({
	selector: 'app-permisos-catalogo',
	standalone: true,
	imports: [PageContainerComponent, PermisosNavComponent, ConclusionBlockComponent, VistasComponent],
	template: `
		<app-page-container heading="Catálogo de capabilities">
			<app-permisos-nav active="catalogo" />
			<app-conclusion-block
				[tone]="conclusion().tone"
				eyebrow="Catálogo · ahora"
				[conclusion]="conclusion().text"
				[explanation]="conclusion().detail"
			/>
			<app-vistas />
		</app-page-container>
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PermisosCatalogoComponent {
	private readonly vistas = inject(VistasFacade);

	/** Sin datos (cargando o con error) nunca se presenta como «en orden» (INV-S07). */
	readonly conclusion = computed(() => {
		const { loading, error, estadisticas } = this.vistas.vm();
		if (loading) return { tone: 'unknown' as const, text: 'Cargando catálogo…', detail: null };
		if (error) {
			return { tone: 'unknown' as const, text: 'No se pudo cargar el catálogo', detail: 'Actualiza para reintentar.' };
		}
		const caps = `${estadisticas.total} ${estadisticas.total === 1 ? 'capability' : 'capabilities'}`;
		const mods = `${estadisticas.totalModulos} ${estadisticas.totalModulos === 1 ? 'módulo' : 'módulos'}`;
		return { tone: 'neutral' as const, text: `${caps} en ${mods}`, detail: 'Cada una se asigna a roles y usuarios desde sus secciones.' };
	});
}
