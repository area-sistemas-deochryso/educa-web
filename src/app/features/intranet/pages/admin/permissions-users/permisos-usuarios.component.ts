import { ChangeDetectionStrategy, Component, computed, effect, HostListener, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';

import { ConclusionBlockComponent, PageContainerComponent, type ConclusionTone } from '@shared/components';
import type { HasPendingChanges } from '@core/guards';
import type { UsuarioBusqueda } from '@core/services';
import { UnsavedChangesPromptService } from '@intranet-shared/services';

import {
	CapabilityAccessChecksComponent,
	CapabilityScopeDetailComponent,
	CapabilityScopesFacade,
	PermisosNavComponent,
} from '../permisos-hub';
import { PermissionsUsersDataFacade } from './services';
import { EduAutoComplete, EduButton, EduConfirmationService, EduConfirmDialog, EduInputText, EduSelect, EduTemplate, EduTooltip } from '@edu-ui';

type OverrideMode = 'role' | 'grant' | 'deny';
type RowStateKey = 'inherited' | 'grant' | 'deny' | 'none';

interface RowState {
	key: RowStateKey;
	label: string;
	icon: string;
	mode: OverrideMode;
}

@Component({
	selector: 'app-permissions-users',
	standalone: true,
	imports: [
		FormsModule,
		EduButton,
		EduTooltip,
		EduSelect,
		EduInputText,
		EduAutoComplete,
		EduTemplate,
		PageContainerComponent,
		ConclusionBlockComponent,
		PermisosNavComponent,
		CapabilityAccessChecksComponent,
		CapabilityScopeDetailComponent,
		EduConfirmDialog,
	],
	providers: [EduConfirmationService, UnsavedChangesPromptService],
	templateUrl: './permisos-usuarios.component.html',
	styleUrl: './permisos-usuarios.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PermissionsUsersComponent implements OnInit, HasPendingChanges {
	private facade = inject(PermissionsUsersDataFacade);
	private unsavedPrompt = inject(UnsavedChangesPromptService);
	private readonly route = inject(ActivatedRoute, { optional: true });
	readonly vm = this.facade.vm;
	private scopesFacade = inject(CapabilityScopesFacade);
	readonly scopes = this.scopesFacade.scopes;
	readonly saving = signal(false);
	private readonly expanded = signal<ReadonlySet<number>>(new Set());
	/** Cambia al quedarse tras un aviso: recrea el rol y el buscador, que ya muestran la selección rechazada. */
	readonly selectionResetKey = signal(0);

	/** Qué decir arriba: sin usuario elegido guía; con usuario resume sus excepciones sobre el rol. */
	readonly conclusion = computed<{ tone: ConclusionTone; eyebrow: string; text: string; detail: string | null }>(() => {
		const { loading, error, selectedUsuario, overview, overrideSummary } = this.vm();
		if (error) {
			return { tone: 'unknown', eyebrow: 'Usuario · ahora', text: 'No se pudieron cargar los datos', detail: 'Actualiza para reintentar.' };
		}
		if (!selectedUsuario) {
			return { tone: 'neutral', eyebrow: 'Usuario', text: 'Elige un usuario', detail: 'Busca por nombre o DNI para ver y editar sus excepciones.' };
		}
		const eyebrow = selectedUsuario.nombreCompleto;
		if (loading || !overview) {
			return { tone: 'unknown', eyebrow, text: 'Cargando permisos…', detail: null };
		}
		const { grants, denies, effective } = overrideSummary;
		if (grants + denies === 0) {
			return { tone: 'ok', eyebrow, text: 'Sin excepciones', detail: `Usa exactamente lo que da su rol: ${effective} capabilities.` };
		}
		const parts = [
			grants > 0 ? `${grants} ${grants === 1 ? 'concedida' : 'concedidas'}` : null,
			denies > 0 ? `${denies} ${denies === 1 ? 'negada' : 'negadas'}` : null,
		].filter(Boolean);
		return { tone: 'neutral', eyebrow, text: `${grants + denies} ${grants + denies === 1 ? 'excepción' : 'excepciones'} sobre su rol`, detail: `${parts.join(' · ')}. Efectivas: ${effective} capabilities.` };
	});

	/** Persona pedida por `?usuario=` (enlace desde el directorio); se aplica cuando el catálogo ya trae los roles. */
	private pendingDeepLink: UsuarioBusqueda | null = null;

	constructor() {
		effect(() => {
			const { roles } = this.vm();
			if (!this.pendingDeepLink || roles.length === 0) return;
			const usuario = this.pendingDeepLink;
			this.pendingDeepLink = null;
			this.facade.selectUsuario(usuario);
			const rol = roles.find((r) => r.label.toLowerCase() === usuario.rol.toLowerCase());
			if (rol) this.facade.setSelectedRolId(rol.value);
		});
	}

	ngOnInit(): void {
		this.pendingDeepLink = this.readUsuarioQueryParam();
		this.facade.loadCatalogAndMatrix();
		this.scopesFacade.load();
	}

	/** `?usuario=<id>` con `dni`, `nombre` y `rol` opcionales (los pone el enlace del directorio). */
	private readUsuarioQueryParam(): UsuarioBusqueda | null {
		const params = this.route?.snapshot.queryParamMap;
		const id = Number(params?.get('usuario'));
		if (!params || !Number.isInteger(id) || id <= 0) return null;
		const dni = params.get('dni') ?? undefined;
		return { id, nombreCompleto: params.get('nombre') ?? dni ?? `Usuario ${id}`, rol: params.get('rol') ?? '', dni };
	}

	refresh(): void {
		this.facade.refresh();
	}

	onSearchUsers(event: { query: string }): void {
		const rolId = this.vm().selectedRolId;
		const rolRow = this.vm().roles.find((r) => r.value === rolId);
		this.facade.searchUsers(event.query, rolRow?.label);
	}

	async onSelectUsuario(usuario: UsuarioBusqueda): Promise<void> {
		if (this.vm().selectedUsuario?.id === usuario.id) return;
		if (!(await this.confirmDiscardOrSave())) return;
		this.facade.selectUsuario(usuario);
		if (this.vm().selectedRolId) {
			this.facade.setSelectedRolId(this.vm().selectedRolId);
		}
	}

	async onRolChange(rolId: number | null): Promise<void> {
		if (rolId === this.vm().selectedRolId) return;
		if (!(await this.confirmDiscardOrSave())) return;
		this.facade.setSelectedRolId(rolId);
	}

	hasPendingChanges(): boolean {
		return this.vm().pendingChanges > 0;
	}

	/** `true` si se puede seguir: sin borrador, descartado o guardado. */
	confirmLeave(): Promise<boolean> {
		const { pendingChanges, selectedUsuario } = this.vm();
		if (pendingChanges === 0) return Promise.resolve(true);
		const plural = pendingChanges === 1 ? 'un cambio sin guardar' : `${pendingChanges} cambios sin guardar`;
		const who = selectedUsuario ? ` de ${selectedUsuario.nombreCompleto}` : '';
		return this.unsavedPrompt.confirmProceed({
			message: `Tienes ${plural} en las excepciones${who}. Se pierden si sigues sin guardar.`,
			canSave: true,
			save: () => this.saveAndWait(),
		});
	}

	/** Recargar o cerrar la pestaña no pasa por el router: solo el navegador puede preguntar. */
	@HostListener('window:beforeunload', ['$event'])
	protected onBeforeUnload(event: BeforeUnloadEvent): void {
		if (this.hasPendingChanges()) event.preventDefault();
	}

	/** Al quedarse, los controles de selección vuelven a lo vigente. */
	private async confirmDiscardOrSave(): Promise<boolean> {
		const proceed = await this.confirmLeave();
		if (!proceed) this.selectionResetKey.update((n) => n + 1);
		return proceed;
	}

	private saveAndWait(): Promise<boolean> {
		this.saving.set(true);
		return new Promise<boolean>((resolve) => {
			this.facade.saveOverrides((saved) => {
				this.saving.set(false);
				resolve(saved);
			});
		});
	}

	saveOverrides(): void {
		this.saving.set(true);
		this.facade.saveOverrides(() => this.saving.set(false));
	}

	discardChanges(): void {
		this.facade.discardChanges();
	}

	setOverride(capId: number, mode: OverrideMode): void {
		this.facade.setOverride(capId, mode);
	}

	onCapBusquedaChange(term: string): void {
		this.facade.setCapBusqueda(term);
	}

	onSoloExcepcionChange(value: boolean): void {
		this.facade.setSoloExcepcion(value);
	}

	async resetSelection(): Promise<void> {
		if (!(await this.confirmDiscardOrSave())) return;
		this.facade.resetSelection();
	}

	isExpanded(capId: number): boolean {
		return this.expanded().has(capId);
	}

	toggleExpanded(capId: number): void {
		this.expanded.update((current) => {
			const next = new Set(current);
			if (!next.delete(capId)) next.add(capId);
			return next;
		});
	}

	/** Estado de la capability respecto al rol: texto + icono, no solo color. */
	rowState(capId: number): RowState {
		const { grantIds, denyIds, overview } = this.vm();
		if (denyIds.includes(capId)) return { key: 'deny', label: 'Negada', icon: 'pi-ban', mode: 'deny' };
		if (grantIds.includes(capId)) return { key: 'grant', label: 'Concedida', icon: 'pi-plus-circle', mode: 'grant' };
		if (overview?.inheritedCapabilityIds.includes(capId)) {
			return { key: 'inherited', label: 'Heredada', icon: 'pi-id-card', mode: 'role' };
		}
		return { key: 'none', label: 'Sin acceso', icon: 'pi-minus-circle', mode: 'role' };
	}
}
