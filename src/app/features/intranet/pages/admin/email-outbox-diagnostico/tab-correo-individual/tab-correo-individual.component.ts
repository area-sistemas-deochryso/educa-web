import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { TableSkeletonComponent } from '@intranet-shared/components';
import type { SkeletonColumnDef } from '@intranet-shared/components';
import { ConclusionBlockComponent, EmptyCardComponent } from '@shared/components';

import { CorreoBlacklistCardComponent } from './components/correo-blacklist-card/correo-blacklist-card.component';
import { CorreoDetailDrawerComponent } from './components/correo-detail-drawer/correo-detail-drawer.component';
import { CorreoHeaderComponent } from './components/correo-header/correo-header.component';
import { CorreoHistoriaListComponent } from './components/correo-historia-list/correo-historia-list.component';
import { CorreoPersonasListComponent } from './components/correo-personas-list/correo-personas-list.component';
import { CorreoResumenComponent } from './components/correo-resumen/correo-resumen.component';
import { EmailDiagnosticoHistoriaItem, PersonaConCorreoDto } from './models/correo-individual.models';
import { CorreoIndividualFacade, CorreoIndividualService } from './services';
import { buildCorreoConclusion } from './utils/correo-conclusion';
import { sanitizeEmailPreviewHtml } from './utils/email-preview-html';

@Component({
	selector: 'app-tab-correo-individual',
	standalone: true,
	imports: [
		EmptyCardComponent,
		TableSkeletonComponent,
		CorreoHeaderComponent,
		CorreoResumenComponent,
		CorreoBlacklistCardComponent,
		CorreoPersonasListComponent,
		CorreoHistoriaListComponent,
		CorreoDetailDrawerComponent,
		ConclusionBlockComponent,
	],
	templateUrl: './tab-correo-individual.component.html',
	styleUrl: './tab-correo-individual.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TabCorreoIndividualComponent {
	// #region Inputs
	readonly openDia = output<void>();
	readonly initialCorreo = input<string | null>(null);
	// #endregion

	// #region Dependencias
	private facade = inject(CorreoIndividualFacade);
	private api = inject(CorreoIndividualService);
	// #endregion

	// #region Estado
	readonly vm = this.facade.vm;
	readonly conclusion = computed(() => {
		const vm = this.vm();
		return buildCorreoConclusion({
			loading: vm.loading,
			failed: vm.error !== null,
			resumen: vm.resumen,
			blacklist: vm.blacklist,
		});
	});
	readonly skeletonColumns: SkeletonColumnDef[] = [{ width: 'flex', cellType: 'text-subtitle' }];
	// #endregion

	// #region Drawer state
	readonly drawerVisible = signal(false);
	readonly drawerItem = signal<EmailDiagnosticoHistoriaItem | null>(null);
	readonly drawerHtml = signal<string | null>(null);
	readonly drawerLoadingHtml = signal(false);
	// #endregion

	// #region Lifecycle
	constructor() {
		let initializado = false;
		effect(() => {
			const correo = this.initialCorreo();
			if (!initializado && correo) {
				initializado = true;
				this.facade.setCorreoInput(correo);
				this.facade.buscar(correo);
			}
		});
	}
	// #endregion

	// #region Handlers
	onCorreoInputChange(value: string): void {
		this.facade.setCorreoInput(value);
	}

	onBuscar(correo: string): void {
		this.facade.buscar(correo);
	}

	onLimpiar(): void {
		this.facade.limpiar();
	}

	onTypeaheadQuery(q: string): void {
		this.facade.onTypeaheadQuery(q);
	}

	onSeleccionarPersona(persona: PersonaConCorreoDto): void {
		this.facade.seleccionarPersona(persona);
	}
	// #endregion

	// #region Drawer handlers
	onViewDetail(item: EmailDiagnosticoHistoriaItem): void {
		this.drawerItem.set(item);
		this.drawerHtml.set(null);
		this.drawerVisible.set(true);
	}

	onDrawerVisibleChange(visible: boolean): void {
		this.drawerVisible.set(visible);
	}

	onCloseDrawer(): void {
		this.drawerVisible.set(false);
	}

	async onLoadHtml(id: number): Promise<void> {
		this.drawerLoadingHtml.set(true);
		try {
			const res = await firstValueFrom(this.api.obtenerCuerpoHtml(id));
			this.drawerHtml.set(sanitizeEmailPreviewHtml(res.html));
		} catch {
			this.drawerHtml.set('<p style="color:var(--red-600)">No se pudo cargar el contenido.</p>');
		} finally {
			this.drawerLoadingHtml.set(false);
		}
	}
	// #endregion
}
