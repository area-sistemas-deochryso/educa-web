import {
	afterNextRender,
	ChangeDetectionStrategy,
	Component,
	computed,
	effect,
	ElementRef,
	inject,
	HostListener,
	Injector,
	OnInit,
	signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';

import { ConclusionBlockComponent, PageContainerComponent } from '@shared/components';
import type { RolCapabilityMatrixRow } from '@core/services';
import type { HasPendingChanges } from '@core/guards';
import { EduButton, EduConfirmationService, EduConfirmDialog, EduInputText } from '@edu-ui';
import { UnsavedChangesPromptService } from '@intranet-shared/services';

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
		EduConfirmDialog,
	],
	providers: [EduConfirmationService, UnsavedChangesPromptService],
	templateUrl: './permisos-roles.component.html',
	styleUrl: './permisos-roles.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PermissionsRolesComponent implements OnInit, HasPendingChanges {
	private facade = inject(PermissionsRolesFacade);
	private scopesFacade = inject(CapabilityScopesFacade);
	private route = inject(ActivatedRoute);
	private injector = inject(Injector);
	private host = inject<ElementRef<HTMLElement>>(ElementRef);
	private unsavedPrompt = inject(UnsavedChangesPromptService);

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

	/** Con borrador pendiente pregunta antes de cambiar de rol: guardar, descartar o quedarse. */
	async selectRole(row: RolCapabilityMatrixRow): Promise<void> {
		const { selectedRow, dirtyCount } = this.vm();
		if (selectedRow?.rolId === row.rolId) return;
		if (dirtyCount > 0) {
			const proceed = await this.confirmLeave();
			if (!proceed) return;
			// Guardar deja el borrador en 0 (actualización optimista); descartar lo limpia aquí.
			this.facade.discard();
		}
		this.facade.selectRole(row);
	}

	hasPendingChanges(): boolean {
		return this.vm().dirtyCount > 0;
	}

	/** `true` si se puede seguir: sin borrador, descartado o guardado. */
	confirmLeave(): Promise<boolean> {
		const { dirtyCount, selectedRow, selectedCapIds } = this.vm();
		if (dirtyCount === 0) return Promise.resolve(true);
		const plural = dirtyCount === 1 ? 'un cambio sin guardar' : `${dirtyCount} cambios sin guardar`;
		return this.unsavedPrompt.confirmProceed({
			message: `Tienes ${plural} en los permisos del rol ${selectedRow?.rolNombre ?? ''}. Se pierden si sigues sin guardar.`,
			canSave: selectedCapIds.length > 0,
			save: () => this.saveAndWait(),
		});
	}

	/** Recargar o cerrar la pestaña no pasa por el router: solo el navegador puede preguntar. */
	@HostListener('window:beforeunload', ['$event'])
	protected onBeforeUnload(event: BeforeUnloadEvent): void {
		if (this.hasPendingChanges()) event.preventDefault();
	}

	private saveAndWait(): Promise<boolean> {
		this.saving.set(true);
		return new Promise<boolean>((resolve) => {
			this.facade.saveCapabilities((saved) => {
				this.saving.set(false);
				resolve(saved);
			});
		});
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
