import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ConclusionBlockComponent, PageContainerComponent, type ConclusionTone } from '@shared/components';
import type { UsuarioBusqueda } from '@core/services';

import {
	CapabilityAccessChecksComponent,
	CapabilityScopeDetailComponent,
	CapabilityScopesFacade,
	PermisosNavComponent,
} from '../permisos-hub';
import { PermissionsUsersDataFacade } from './services';
import { EduAutoComplete, EduButton, EduInputText, EduSelect, EduTemplate, EduTooltip } from '@edu-ui';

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
	],
	templateUrl: './permisos-usuarios.component.html',
	styleUrl: './permisos-usuarios.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PermissionsUsersComponent implements OnInit {
	private facade = inject(PermissionsUsersDataFacade);
	readonly vm = this.facade.vm;
	private scopesFacade = inject(CapabilityScopesFacade);
	readonly scopes = this.scopesFacade.scopes;
	readonly saving = signal(false);
	private readonly expanded = signal<ReadonlySet<number>>(new Set());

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

	ngOnInit(): void {
		this.facade.loadCatalogAndMatrix();
		this.scopesFacade.load();
	}

	refresh(): void {
		this.facade.refresh();
	}

	onSearchUsers(event: { query: string }): void {
		const rolId = this.vm().selectedRolId;
		const rolRow = this.vm().roles.find((r) => r.value === rolId);
		this.facade.searchUsers(event.query, rolRow?.label);
	}

	onSelectUsuario(usuario: UsuarioBusqueda): void {
		this.facade.selectUsuario(usuario);
		if (this.vm().selectedRolId) {
			this.facade.setSelectedRolId(this.vm().selectedRolId);
		}
	}

	onRolChange(rolId: number | null): void {
		this.facade.setSelectedRolId(rolId);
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

	resetSelection(): void {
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
