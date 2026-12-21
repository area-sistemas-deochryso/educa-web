import { DatePipe, formatDate } from '@angular/common';
import {
	ChangeDetectionStrategy,
	Component,
	computed,
	inject,
	input,
	output,
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { UiMappingService } from '@intranet-shared/services';
import {
	EmailQuarantineDetalleDto,
	EmailQuarantineListaDto,
} from '@data/models';
import { DetailPanelComponent, DetailRow, ToneChipComponent } from '@shared/components';

import { retryRemaining } from '../../utils/retry-remaining';

/** Contenido del detalle de una cuarentena: datos, rebotes previos y sus acciones. */
@Component({
	selector: 'app-quarantine-detail-drawer',
	standalone: true,
	imports: [DetailPanelComponent, ToneChipComponent, DatePipe, RouterLink],
	templateUrl: './quarantine-detail-drawer.component.html',
	styleUrl: './quarantine-detail-drawer.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuarantineDetailDrawerComponent {
	readonly uiMapping = inject(UiMappingService);

	readonly entry = input<EmailQuarantineListaDto | null>(null);
	readonly detalle = input<EmailQuarantineDetalleDto | null>(null);

	readonly release = output<EmailQuarantineListaDto>();

	readonly remaining = computed(() => retryRemaining(this.entry()?.retryAfter, new Date()));

	readonly rows = computed<DetailRow[]>(() => {
		const item = this.entry();
		if (!item) return [];
		const date = (value: string) => formatDate(value, 'dd/MM/yyyy HH:mm', 'en-US');
		const rows: DetailRow[] = [
			{ label: 'Motivo', value: this.uiMapping.getQuarantineMotivoLabel(item.motivo) },
			{ label: 'Cuarentena', value: `${item.quarantineCount} de 3` },
			{ label: 'Reintentar desde', value: item.retryAfter ? date(item.retryAfter) : null },
		];
		const left = this.remaining();
		if (item.estado && left) rows.push({ label: 'Falta para el reintento', value: left });
		rows.push({ label: 'Estado', value: item.estado ? 'Activa' : 'Liberada' });
		rows.push({ label: 'Creada por', value: item.usuarioReg });
		rows.push({ label: 'Creada el', value: date(item.fechaReg) });
		if (!item.estado && item.usuarioMod) rows.push({ label: 'Liberada por', value: item.usuarioMod });
		if (!item.estado && item.fechaMod) rows.push({ label: 'Liberada el', value: date(item.fechaMod) });
		rows.push({ label: 'ID', value: `#${item.id}` });
		return rows;
	});

	onRelease(): void {
		const entry = this.entry();
		if (entry?.estado) this.release.emit(entry);
	}
}
