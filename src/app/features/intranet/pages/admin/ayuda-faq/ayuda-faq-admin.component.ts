// #region Imports
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';

import { CapabilityCatalogItem, PermissionsService } from '@core/services/permissions';
import { logger } from '@core/helpers';
import { PageHeaderComponent } from '@intranet-shared/components';

import { FaqAdminFormDialogComponent } from './components/faq-admin-form-dialog/faq-admin-form-dialog.component';
import { FaqAdminTableComponent } from './components/faq-admin-table/faq-admin-table.component';
import {
	ActualizarFaqRequest,
	CrearFaqRequest,
	FaqAdminDto,
} from './models/faq-admin.models';
import { FaqAdminFacade } from './services/faq-admin.facade';
import { EduButton, EduConfirmDialog, EduConfirmationService, EduInputText, EduMessageService, EduToast, EduTooltip } from '@edu-ui';
// #endregion

/**
 * Vista administrativa de FAQ + wizard (`AYUDA_FAQ_API_MANAGE`, xrepo-panel-ayuda-intranet F7b).
 * Ruta `intranet/admin/ayuda/faq` — el acceso ya lo gatea `permissionsGuard`
 * comparando esa ruta contra la capability `AYUDA_FAQ_API_MANAGE` (seed en
 * `Educa.API/Migrations/Manual/20260724_CreateFaqWizardTables.sql`).
 */
@Component({
	selector: 'app-ayuda-faq-admin',
	standalone: true,
	imports: [FormsModule, EduButton, EduInputText, EduToast, EduTooltip, EduConfirmDialog, PageHeaderComponent, FaqAdminTableComponent, FaqAdminFormDialogComponent],
	providers: [FaqAdminFacade, EduConfirmationService, EduMessageService],
	templateUrl: './ayuda-faq-admin.component.html',
	styleUrl: './ayuda-faq-admin.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AyudaFaqAdminComponent implements OnInit {
	// #region Dependencies
	protected readonly facade = inject(FaqAdminFacade);
	private readonly permissionsService = inject(PermissionsService);
	private readonly confirmationService = inject(EduConfirmationService);
	private readonly destroyRef = inject(DestroyRef);
	// #endregion

	// #region State
	readonly capabilities = signal<CapabilityCatalogItem[]>([]);
	readonly dialogVisible = signal(false);
	readonly selectedFaq = signal<FaqAdminDto | null>(null);
	// #endregion

	ngOnInit(): void {
		this.facade.init();
		this.loadCapabilities();
	}

	// #region Search
	onSearchChange(term: string): void {
		this.facade.setSearchTerm(term);
	}
	// #endregion

	// #region Capturas
	/** Carga masiva: conserva los nombres de archivo (las guías ya apuntan a ellos). */
	onCapturasSeleccionadas(event: Event): void {
		const input = event.target as HTMLInputElement;
		const archivos = Array.from(input.files ?? []);
		input.value = '';
		if (archivos.length === 0) return;
		this.facade.subirImagenes(archivos, false, () => {});
	}
	// #endregion

	// #region Dialog
	onOpenCreate(): void {
		this.selectedFaq.set(null);
		this.dialogVisible.set(true);
	}

	onOpenEdit(faq: FaqAdminDto): void {
		this.selectedFaq.set(faq);
		this.dialogVisible.set(true);
	}

	onDialogVisibleChange(visible: boolean): void {
		this.dialogVisible.set(visible);
		if (!visible) this.selectedFaq.set(null);
	}

	onDialogCancel(): void {
		this.dialogVisible.set(false);
		this.selectedFaq.set(null);
	}

	onDialogSave(event: { id: number | null; request: CrearFaqRequest | ActualizarFaqRequest }): void {
		const closeDialog = (): void => {
			this.dialogVisible.set(false);
			this.selectedFaq.set(null);
		};

		if (event.id === null) {
			this.facade.crear(event.request as CrearFaqRequest, closeDialog);
		} else {
			this.facade.actualizar(event.id, event.request as ActualizarFaqRequest, closeDialog);
		}
	}
	// #endregion

	// #region Delete
	onRemove(faq: FaqAdminDto): void {
		this.confirmationService.confirm({
			header: 'Eliminar FAQ',
			message: `¿Estás seguro de eliminar "${faq.pregunta}"? Dejará de estar visible en la sección pública de ayuda.`,
			acceptLabel: 'Eliminar',
			rejectLabel: 'Cancelar',
			acceptButtonStyleClass: 'p-button-danger',
			rejectButtonStyleClass: 'p-button-text',
			icon: 'pi pi-exclamation-triangle',
			accept: () => this.facade.eliminar(faq, () => {}),
		});
	}
	// #endregion

	// #region Private helpers
	private loadCapabilities(): void {
		this.permissionsService
			.getCapabilityCatalog()
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (catalog) => this.capabilities.set(catalog),
				error: (err) => {
					logger.warn('[AyudaFaqAdminComponent] Error cargando catálogo de capabilities', err?.status);
					this.capabilities.set([]);
				},
			});
	}
	// #endregion
}
