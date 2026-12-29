// #region Imports
import { ChangeDetectionStrategy, Component, HostListener, computed, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';

import type { HasPendingChanges } from '@core/guards';
import { EduButton, EduConfirmDialog, EduConfirmationService, EduMessage, EduTag } from '@edu-ui';
import { UnsavedChangesPromptService } from '@intranet-shared/services';
import { ErrorStateComponent } from '@shared/components';
import { FichaFirmaFacade } from './ficha-firma.facade';
import { FIRMANTE_ETIQUETA, fechaCorta, resumenDeFicha, textoEstadoFirmante } from './ficha-firma.logic';
import { FirmaCanvasComponent } from './firma-canvas.component';
import { VideoPromoComponent } from './video-promo/video-promo.component';
import { VIDEOS_FIRMA } from './video-promo/video-promo.config';
// #endregion

/**
 * Pantalla «Firmar ficha» (xrepo-125 F10, INV-PG28): quien firma ve el resumen y el texto que acepta, elige quién firma
 * y dibuja su firma. Ruta `fichas/:id/firmar`; mismo permiso que el resto de pagos (heredado de la ruta padre).
 * Con un trazo sin confirmar, salir pregunta antes.
 */
@Component({
	selector: 'app-ficha-firma',
	standalone: true,
	imports: [EduButton, EduConfirmDialog, EduMessage, EduTag, ErrorStateComponent, FirmaCanvasComponent, RouterLink, VideoPromoComponent],
	providers: [FichaFirmaFacade, EduConfirmationService, UnsavedChangesPromptService],
	templateUrl: './ficha-firma.component.html',
	styleUrl: './ficha-firma.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FichaFirmaComponent implements HasPendingChanges {
	protected readonly facade = inject(FichaFirmaFacade);
	private readonly route = inject(ActivatedRoute);
	private readonly prompt = inject(UnsavedChangesPromptService);

	private readonly lienzo = viewChild(FirmaCanvasComponent);

	protected readonly videos = VIDEOS_FIRMA;
	protected readonly etiquetaFirmante = FIRMANTE_ETIQUETA;
	protected readonly fecha = fechaCorta;
	protected readonly estadoFirmante = textoEstadoFirmante;
	protected readonly resumen = computed(() => {
		const f = this.facade.ficha();
		return f ? resumenDeFicha(f) : [];
	});
	protected readonly idFicha = computed(() => this.facade.ficha()?.id ?? null);

	constructor() {
		this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
			const id = Number(params.get('id'));
			if (Number.isInteger(id) && id > 0) void this.facade.cargar(id);
			else this.facade.errorCarga.set('La ficha no existe.');
		});
	}

	// #region Cambios sin confirmar
	hasPendingChanges(): boolean {
		return this.facade.hayTrazo() && !this.facade.enviando();
	}

	/** Una firma no se «guarda y sale»: solo se puede quedar o descartar el trazo. */
	confirmLeave(): Promise<boolean> {
		return this.prompt.confirmProceed({
			message: 'Dibujaste una firma que no confirmaste.',
			canSave: false,
			save: () => Promise.resolve(false),
		});
	}

	@HostListener('window:beforeunload', ['$event'])
	protected onBeforeUnload(event: BeforeUnloadEvent): void {
		if (this.hasPendingChanges()) event.preventDefault();
	}
	// #endregion

	protected borrar(): void {
		this.lienzo()?.borrar();
	}

	protected async confirmar(): Promise<void> {
		if (!this.facade.puedeConfirmar()) return;
		const png = await this.lienzo()?.exportar();
		if (!png) {
			this.facade.avisarImagenInvalida();
			return;
		}
		const r = await this.facade.firmar(png);
		if (r.tipo === 'firmada') this.lienzo()?.borrar();
	}
}
