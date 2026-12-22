import { ChangeDetectionStrategy, Component, DestroyRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { downloadBlob } from '@core/helpers';
import { EduButton } from '@edu-ui';
import { FaqService } from '@features/intranet/pages/cross-role/ayuda/services/faq.service';

/**
 * Botón que baja en Word las guías que la persona puede ver: todas, o solo una si recibe `faqId`.
 * El documento lo arma el servidor con el mismo filtro por permisos de la lista, así que nunca trae guías ajenas.
 * Si la descarga falla, el aviso de error lo muestra el interceptor global.
 */
@Component({
	selector: 'app-faq-documento-button',
	standalone: true,
	imports: [EduButton],
	template: `
		<edu-button
			[label]="label()"
			icon="pi pi-file-word"
			severity="secondary"
			size="small"
			[outlined]="true"
			[loading]="descargando()"
			[disabled]="descargando()"
			(click)="descargar()"
		/>
	`,
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FaqDocumentoButtonComponent {
	private readonly faqService = inject(FaqService);
	private readonly destroyRef = inject(DestroyRef);

	/** Sin valor, el documento trae todas las guías visibles. */
	readonly faqId = input<number | null>(null);
	readonly label = input('Descargar en Word');

	readonly descargando = signal(false);

	descargar(): void {
		if (this.descargando()) return;
		const faqId = this.faqId();
		this.descargando.set(true);
		this.faqService
			.descargarDocumento(faqId)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (blob) => {
					downloadBlob(blob, faqId === null ? 'guias-ayuda-educa.docx' : `guia-ayuda-${faqId}.docx`);
					this.descargando.set(false);
				},
				error: () => this.descargando.set(false),
			});
	}
}
