import { formatDate } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';

import { EmailBlacklistEntry, EmailBlacklistMotivo } from '@data/models';
import { EduPaginator, type EduPaginatorPageEvent } from '@edu-ui';
import { UiMappingService } from '@intranet-shared/services';
import { ChipTone, ListCardComponent } from '@shared/components';

interface Chip {
	label: string;
	tone: ChipTone;
}

const MOTIVO_CHIPS: Record<EmailBlacklistMotivo, Chip> = {
	BOUNCE_5XX: { label: 'Rebote', tone: 'critical' },
	BOUNCE_MAILBOX_FULL: { label: 'Buzón lleno', tone: 'warn' },
	MANUAL: { label: 'Manual', tone: 'neutral' },
	BULK_IMPORT: { label: 'Carga masiva', tone: 'neutral' },
	FORMAT_INVALID: { label: 'Formato inválido', tone: 'warn' },
};

/** Lista de bloqueos como tarjetas seleccionables, con paginación del servidor. */
@Component({
	selector: 'app-blacklist-list',
	standalone: true,
	imports: [ListCardComponent, EduPaginator],
	templateUrl: './blacklist-list.component.html',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BlacklistListComponent {
	private readonly uiMapping = inject(UiMappingService);

	// #region Inputs / Outputs
	readonly items = input.required<EmailBlacklistEntry[]>();
	readonly loading = input(false);
	readonly total = input(0);
	readonly page = input(1);
	readonly pageSize = input(20);
	readonly hasActiveFilters = input(false);
	readonly loadFailed = input(false);
	readonly selectedId = input<number | null>(null);

	readonly viewDetail = output<EmailBlacklistEntry>();
	readonly pageChange = output<EduPaginatorPageEvent>();
	// #endregion

	readonly cards = computed(() =>
		this.items().map((item) => {
			const fallos = item.intentosFallidos === 1 ? '1 fallo' : `${item.intentosFallidos} fallos`;
			const fecha = item.fechaUltimoFallo ? ` · ${formatDate(item.fechaUltimoFallo, 'dd/MM', 'en-US')}` : '';
			return { item, meta: `${fallos}${fecha}`, chip: this.chipFor(item) };
		}),
	);

	private chipFor(item: EmailBlacklistEntry): Chip {
		if (!item.estado) return { label: 'Despejada', tone: 'neutral' };
		return (
			MOTIVO_CHIPS[item.motivo] ?? { label: this.uiMapping.getBlacklistMotivoLabel(item.motivo), tone: 'neutral' }
		);
	}
}
