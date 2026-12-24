import { ChangeDetectionStrategy, Component, ElementRef, input, output, viewChild } from '@angular/core';

import { FaqDto } from '@features/intranet/pages/cross-role/ayuda/models/faq.models';
import { EduButton } from '@edu-ui';
import { FaqDocumentoButtonComponent } from '../faq-documento-button/faq-documento-button.component';
import { CategoriaChip, ModuloCard } from '../../services/ayuda-qa.facade';

/**
 * Cabecera presentacional con dos estados: inicial (buscador grande + «más consultadas»
 * + salida a ticket) y compacta (en cuanto hay búsqueda o categoría activa).
 * Los chips de categoría se muestran en ambos estados.
 */
@Component({
	selector: 'app-faq-header',
	standalone: true,
	imports: [EduButton, FaqDocumentoButtonComponent],
	templateUrl: './faq-header.component.html',
	styleUrl: './faq-header.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FaqHeaderComponent {
	// #region Inputs / Outputs
	readonly compact = input.required<boolean>();
	readonly searchTerm = input.required<string>();
	readonly categoria = input<string | null>(null);
	readonly chips = input.required<CategoriaChip[]>();
	readonly resultCount = input.required<number>();
	readonly populares = input<FaqDto[]>([]);
	readonly hasFilters = input(false);
	/** Tarjetas de módulo (vista general) y módulo abierto, si lo hay. */
	readonly modulos = input<ModuloCard[]>([]);
	readonly moduloActivo = input<{ id: string; titulo: string } | null>(null);

	readonly searchChange = output<string>();
	readonly categoriaChange = output<string | null>();
	readonly moduloChange = output<string | null>();
	readonly faqSelected = output<number>();
	readonly ticketRequested = output<void>();
	readonly filtersCleared = output<void>();
	// #endregion

	private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

	focusSearch(): void {
		this.searchInput()?.nativeElement.focus();
	}

	/** Pulsar la categoría activa la quita (equivale a «Todas»). */
	onCategoria(value: string | null): void {
		this.categoriaChange.emit(value !== null && value === this.categoria() ? null : value);
	}

	onClear(): void {
		this.filtersCleared.emit();
		this.focusSearch();
	}

	onSearchInput(event: Event): void {
		this.searchChange.emit((event.target as HTMLInputElement).value);
	}
}
