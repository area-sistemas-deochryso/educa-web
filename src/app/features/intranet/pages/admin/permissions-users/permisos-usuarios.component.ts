import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { ConclusionBlockComponent, PageContainerComponent, type ConclusionTone } from '@shared/components';
import type { UsuarioBusqueda } from '@core/services';

import { PermisosNavComponent } from '../permisos-hub';
import { PermissionsUsersDataFacade } from './services';
import { EduAutoComplete, EduButton, EduDialog, EduInputText, EduSelect, EduTag, EduTemplate, EduTooltip } from '@edu-ui';

@Component({
	selector: 'app-permissions-users',
	standalone: true,
	imports: [
		FormsModule,
		EduButton,
		EduDialog,
		EduTooltip,
		EduTag,
		EduSelect,
		EduInputText,
		EduAutoComplete,
		EduTemplate,
		PageContainerComponent,
		ConclusionBlockComponent,
		PermisosNavComponent],
	templateUrl: './permisos-usuarios.component.html',
	styleUrl: './permisos-usuarios.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PermissionsUsersComponent implements OnInit {
	private facade = inject(PermissionsUsersDataFacade);
	readonly vm = this.facade.vm;
	readonly saving = signal(false);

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

	openEditDialog(): void {
		this.facade.openEditDialog();
	}

	saveOverrides(): void {
		this.saving.set(true);
		this.facade.saveOverrides(() => this.saving.set(false));
	}

	closeDialog(): void {
		this.facade.closeDialog();
	}

	toggleGrant(capId: number): void {
		this.facade.toggleGrant(capId);
	}

	toggleDeny(capId: number): void {
		this.facade.toggleDeny(capId);
	}

	onActiveModuloIndexChange(index: number): void {
		this.facade.setActiveModuloIndex(index);
	}

	onCapBusquedaChange(term: string): void {
		this.facade.setCapBusqueda(term);
	}

	resetSelection(): void {
		this.facade.resetSelection();
	}

	onDialogVisibleChange(visible: boolean): void {
		if (!visible) {
			this.facade.closeDialog();
		}
	}
}
