import { formatDate } from '@angular/common';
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
import { EmailBlacklistEntry } from '@data/models';
import { DetailPanelComponent, DetailRow, ToneChipComponent } from '@shared/components';

/** Contenido del detalle de un bloqueo: auditoría completa y sus acciones. */
@Component({
	selector: 'app-blacklist-detail-drawer',
	standalone: true,
	imports: [DetailPanelComponent, ToneChipComponent, RouterLink],
	templateUrl: './blacklist-detail-drawer.component.html',
	styleUrl: './blacklist-detail-drawer.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BlacklistDetailDrawerComponent {
	readonly uiMapping = inject(UiMappingService);

	// #region Inputs
	readonly entry = input<EmailBlacklistEntry | null>(null);
	// #endregion

	// #region Outputs
	readonly despejar = output<EmailBlacklistEntry>();
	readonly unblock = output<EmailBlacklistEntry>();
	// #endregion

	readonly rows = computed<DetailRow[]>(() => {
		const item = this.entry();
		if (!item) return [];
		const date = (value: string) => formatDate(value, 'dd/MM/yyyy HH:mm', 'en-US');
		const rows: DetailRow[] = [
			{ label: 'Motivo', value: this.uiMapping.getBlacklistMotivoLabel(item.motivo) },
			{ label: 'Fallos', value: item.intentosFallidos },
			{ label: 'Estado', value: item.estado ? 'Activa' : 'Despejada' },
		];
		if (item.fechaPrimerFallo) rows.push({ label: 'Primer fallo', value: date(item.fechaPrimerFallo) });
		if (item.fechaUltimoFallo) rows.push({ label: 'Último fallo', value: date(item.fechaUltimoFallo) });
		rows.push({ label: 'Bloqueado por', value: item.usuarioReg });
		rows.push({ label: 'Bloqueado el', value: date(item.fechaReg) });
		if (!item.estado && item.usuarioMod) rows.push({ label: 'Despejado por', value: item.usuarioMod });
		if (!item.estado && item.fechaMod) rows.push({ label: 'Despejado el', value: date(item.fechaMod) });
		rows.push({ label: 'ID', value: `#${item.id}` });
		return rows;
	});

	onDespejar(): void {
		const entry = this.entry();
		if (entry?.estado) this.despejar.emit(entry);
	}

	onUnblock(): void {
		const entry = this.entry();
		if (entry?.estado) this.unblock.emit(entry);
	}
}
