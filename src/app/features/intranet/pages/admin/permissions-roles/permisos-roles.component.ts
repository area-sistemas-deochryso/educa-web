import {
	afterNextRender,
	ChangeDetectionStrategy,
	Component,
	computed,
	effect,
	ElementRef,
	inject,
	Injector,
	OnInit,
	signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';

import { ConclusionBlockComponent, PageContainerComponent } from '@shared/components';
import type { RolCapabilityMatrixRow } from '@core/services';
import { EduButton, EduInputText } from '@edu-ui';

import { PermissionsRolesFacade } from './services';
import {
	CapabilityAccessChecksComponent,
	CapabilityScopeDetailComponent,
	CapabilityScopesFacade,
	PermisosNavComponent,
} from '../permisos-hub';
import { buildConclusion, buildStats } from '../permisos-hub/permisos-hub.summary';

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

/** Roles a la izquierda; a la derecha las capabilities del rol elegido, por módulo, con lo que habilita cada una. */
@Component({
	selector: 'app-permissions-roles',
	standalone: true,
	imports: [
		FormsModule,
		EduButton,
		EduInputText,
		PageContainerComponent,
		ConclusionBlockComponent,
		PermisosNavComponent,
		CapabilityAccessChecksComponent,
		CapabilityScopeDetailComponent,
	],
	templateUrl: './permisos-roles.component.html',
	styleUrl: './permisos-roles.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PermissionsRolesComponent implements OnInit {
	private facade = inject(PermissionsRolesFacade);
	private scopesFacade = inject(CapabilityScopesFacade);
	private route = inject(ActivatedRoute);
	private injector = inject(Injector);
	private host = inject<ElementRef<HTMLElement>>(ElementRef);

	readonly vm = this.facade.vm;
	readonly scopes = this.scopesFacade.scopes;
	readonly saving = signal(false);
	private readonly expanded = signal<ReadonlySet<number>>(new Set());
	private readonly queryParams = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });

	/** Sin dato (error de carga) nunca se presenta como «en orden» (INV-S07). */
	readonly conclusion = computed(() => {
		const { loading, error, catalog, matrixRows } = this.vm();
		return buildConclusion(error ? null : buildStats(catalog, matrixRows), loading);
	});

	constructor() {
		// Rol inicial: el de ?rol= si existe, sino el primero. Solo mientras no haya uno elegido.
		effect(() => {
			const { matrixRows, selectedRow } = this.vm();
			if (selectedRow || matrixRows.length === 0) return;

			const params = this.queryParams();
			const rolId = Number(params.get('rol'));
			const row = matrixRows.find((r) => r.rolId === rolId) ?? matrixRows[0];
			this.facade.selectRole(row);

			const modulo = params.get('modulo');
			if (modulo) afterNextRender(() => this.scrollToModulo(modulo), { injector: this.injector });
		});
	}

	ngOnInit(): void {
		this.facade.loadAll();
		this.scopesFacade.load();
	}

	roleDescription(rolNombre: string): string {
		return ROLE_DESCRIPTIONS[rolNombre] ?? 'Rol del sistema';
	}

	/** Con cambios sin guardar solo se puede seguir en el rol que se está editando. */
	isRoleLocked(row: RolCapabilityMatrixRow): boolean {
		const { dirtyCount, selectedRow } = this.vm();
		return dirtyCount > 0 && selectedRow?.rolId !== row.rolId;
	}

	isExpanded(capId: number): boolean {
		return this.expanded().has(capId);
	}

	toggleExpanded(capId: number): void {
		this.expanded.update((set) => {
			const next = new Set(set);
			if (!next.delete(capId)) next.add(capId);
			return next;
		});
	}

	refresh(): void {
		this.facade.refresh();
	}

	selectRole(row: RolCapabilityMatrixRow): void {
		if (this.isRoleLocked(row)) return;
		this.facade.selectRole(row);
	}

	saveCapabilities(): void {
		this.saving.set(true);
		this.facade.saveCapabilities(() => this.saving.set(false));
	}

	discard(): void {
		this.facade.discard();
	}

	toggleCapability(capId: number): void {
		this.facade.toggleCapability(capId);
	}

	toggleModulo(index: number): void {
		this.facade.toggleModuloAt(index);
	}

	onCapBusquedaChange(term: string): void {
		this.facade.setCapBusqueda(term);
	}

	private scrollToModulo(nombre: string): void {
		const index = this.vm().modulosCapabilities.findIndex((m) => m.nombre.toLowerCase() === nombre.toLowerCase());
		if (index < 0) return;
		this.host.nativeElement.querySelector(`[data-modulo-index="${index}"]`)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
	}
}
