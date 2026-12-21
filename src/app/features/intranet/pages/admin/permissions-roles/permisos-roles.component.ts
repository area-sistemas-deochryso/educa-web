import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ConclusionBlockComponent, PageContainerComponent } from '@shared/components';

import { PermissionsRolesFacade } from './services';
import type { RolCapabilityMatrixRow } from '@core/services';
import { PermisosNavComponent } from '../permisos-hub';
import { buildConclusion } from '../permisos-hub/permisos-hub.summary';
import { EduButton, EduCheckbox, EduDialog, EduDrawer, EduInputText, EduTable, EduTag, EduTooltip } from '@edu-ui';

const ROLE_DESCRIPTIONS: Record<string, string> = {
	Director: 'Acceso completo al sistema administrativo',
	'Asistente Administrativo': 'Apoyo en gestión administrativa y operativa',
	Promotor: 'Promotor de la institución',
	Profesor: 'Gestión de clases, asistencia y calificaciones',
	Estudiante: 'Acceso a información académica personal',
	'Coordinador Académico': 'Coordinación académica y seguimiento pedagógico',
	Apoderado: 'Seguimiento académico de sus hijos',
	Administrador: 'Acceso universal a herramientas de sistema',
};

@Component({
	selector: 'app-permissions-roles',
	standalone: true,
	imports: [FormsModule, EduTable, EduButton, EduDialog, EduTooltip, EduTag, EduInputText, EduCheckbox, EduDrawer, PageContainerComponent, ConclusionBlockComponent, PermisosNavComponent],
	templateUrl: './permisos-roles.component.html',
	styleUrl: './permisos-roles.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PermissionsRolesComponent implements OnInit {
	private facade = inject(PermissionsRolesFacade);
	readonly vm = this.facade.vm;
	readonly saving = signal(false);

	/** Sin dato (error de carga) nunca se presenta como «en orden» (INV-S07). */
	readonly conclusion = computed(() => {
		const { loading, error, estadisticas, matrixRows } = this.vm();
		const stats = error
			? null
			: {
					roles: estadisticas.totalRoles,
					capabilities: estadisticas.totalCapabilities,
					modulos: estadisticas.totalModulos,
					rolesSinCapabilities: matrixRows.filter((r) => r.capabilityIds.length === 0).map((r) => r.rolNombre),
				};
		return buildConclusion(stats, loading);
	});

	roleDescription(rolNombre: string): string {
		return ROLE_DESCRIPTIONS[rolNombre] ?? 'Rol del sistema';
	}

	ngOnInit(): void {
		this.facade.loadAll();
	}

	refresh(): void {
		this.facade.refresh();
	}

	editRole(row: RolCapabilityMatrixRow): void {
		this.facade.openEditDialog(row);
	}

	saveCapabilities(): void {
		this.saving.set(true);
		this.facade.saveCapabilities(() => this.saving.set(false));
	}

	openDetail(row: RolCapabilityMatrixRow): void {
		this.facade.openDetail(row);
	}

	closeDetail(): void {
		this.facade.closeDetail();
	}

	editFromDetail(): void {
		this.facade.editFromDetail();
	}

	toggleCapability(capId: number): void {
		this.facade.toggleCapability(capId);
	}

	toggleAllCapabilitiesModulo(): void {
		this.facade.toggleAllCapabilitiesModulo();
	}

	onActiveModuloIndexChange(index: number): void {
		this.facade.setActiveModuloIndex(index);
	}

	onCapBusquedaChange(term: string): void {
		this.facade.setCapBusqueda(term);
	}

	onDialogVisibleChange(visible: boolean): void {
		if (!visible) {
			this.facade.closeDialog();
		}
	}

	onDrawerVisibleChange(visible: boolean): void {
		if (!visible) {
			this.facade.closeDetail();
		}
	}
}
