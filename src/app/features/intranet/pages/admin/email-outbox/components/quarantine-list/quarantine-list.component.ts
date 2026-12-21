import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';

import { EmailQuarantineListaDto } from '@data/models';
import { EduPaginator, type EduPaginatorPageEvent } from '@edu-ui';
import { UiMappingService } from '@intranet-shared/services';
import { ChipTone, ListCardComponent } from '@shared/components';

import { retryRemaining } from '../../utils/retry-remaining';

/** Lista de cuarentenas como tarjetas seleccionables, con paginación del servidor. */
@Component({
	selector: 'app-quarantine-list',
	standalone: true,
	imports: [ListCardComponent, EduPaginator],
	templateUrl: './quarantine-list.component.html',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuarantineListComponent {
	private readonly uiMapping = inject(UiMappingService);

	readonly items = input.required<EmailQuarantineListaDto[]>();
	readonly loading = input(false);
	readonly total = input(0);
	readonly page = input(1);
	readonly pageSize = input(20);
	readonly hasActiveFilters = input(false);
	readonly loadFailed = input(false);
	readonly selectedId = input<number | null>(null);

	readonly viewDetail = output<EmailQuarantineListaDto>();
	readonly pageChange = output<EduPaginatorPageEvent>();

	// El tiempo restante se recalcula con cada carga de la lista.
	readonly cards = computed(() => {
		const now = new Date();
		return this.items().map((item) => ({
			item,
			meta: `${this.uiMapping.getQuarantineMotivoLabel(item.motivo)} · ${item.quarantineCount} de 3`,
			chip: this.chipFor(item, now),
		}));
	});

	private chipFor(item: EmailQuarantineListaDto, now: Date): { label: string; tone: ChipTone } {
		if (!item.estado) return { label: 'Liberada', tone: 'neutral' };
		const left = retryRemaining(item.retryAfter, now);
		if (!left) return { label: 'Activa', tone: 'warn' };
		return { label: left.charAt(0).toUpperCase() + left.slice(1), tone: 'warn' };
	}
}
