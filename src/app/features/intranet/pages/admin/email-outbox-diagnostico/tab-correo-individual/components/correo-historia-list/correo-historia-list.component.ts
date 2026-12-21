import { formatDate } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';

import { CorrelationIdPillComponent } from '@intranet-shared/components';
import {
	ChipTone,
	DetailPanelComponent,
	DetailRow,
	ListCardComponent,
	ListDetailComponent,
} from '@shared/components';
import { EduPaginator, type EduPaginatorPageEvent } from '@edu-ui';

import { EmailDiagnosticoHistoriaItem } from '../../models/correo-individual.models';

const ESTADOS: Record<string, { label: string; tone: ChipTone }> = {
	SENT: { label: 'Enviado', tone: 'ok' },
	FAILED: { label: 'Fallido', tone: 'critical' },
	PENDING: { label: 'Pendiente', tone: 'warn' },
	RETRYING: { label: 'Reintentando', tone: 'warn' },
	FAILED_BLACKLISTED: { label: 'Bloqueado', tone: 'critical' },
};

const dateTime = (value: string) => formatDate(value, 'dd/MM/yyyy HH:mm', 'en-US');

/** Intentos de envío a un correo: tarjetas seleccionables con su detalle al lado. */
@Component({
	selector: 'app-correo-historia-list',
	standalone: true,
	imports: [
		CorrelationIdPillComponent,
		DetailPanelComponent,
		ListCardComponent,
		ListDetailComponent,
		EduPaginator,
	],
	templateUrl: './correo-historia-list.component.html',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CorreoHistoriaListComponent {
	readonly data = input.required<EmailDiagnosticoHistoriaItem[]>();
	readonly viewDetail = output<EmailDiagnosticoHistoriaItem>();

	// #region Paginación y selección
	private readonly pageIndex = signal(0);
	readonly pageSize = signal(10);
	readonly first = computed(() => {
		const last = Math.max(0, Math.ceil(this.data().length / this.pageSize()) - 1);
		return Math.min(this.pageIndex(), last) * this.pageSize();
	});
	readonly cards = computed(() =>
		this.data()
			.slice(this.first(), this.first() + this.pageSize())
			.map((item) => ({
				item,
				meta: `${dateTime(item.fecha)} · ${item.tipo}`,
				estado: this.estado(item.estado),
			})),
	);

	private readonly selectedId = signal<number | null>(null);
	readonly selected = computed(() => this.data().find((item) => item.id === this.selectedId()) ?? null);
	readonly detailRows = computed<DetailRow[]>(() => {
		const item = this.selected();
		if (!item) return [];
		const rows: DetailRow[] = [
			{ label: 'Fecha', value: dateTime(item.fecha) },
			{ label: 'Tipo', value: item.tipo },
			{ label: 'Estado', value: this.estado(item.estado).label },
			{ label: 'Tipo de fallo', value: item.tipoFallo },
			{ label: 'Intentos', value: item.intentos },
		];
		if (item.remitente) rows.push({ label: 'Remitente', value: item.remitente });
		if (item.bounceSource) rows.push({ label: 'Origen del rebote', value: item.bounceSource });
		if (item.bounceDetectedAt) rows.push({ label: 'Rebote detectado', value: dateTime(item.bounceDetectedAt) });
		return rows;
	});
	// #endregion

	estado(estado: string): { label: string; tone: ChipTone } {
		return ESTADOS[estado] ?? { label: estado, tone: 'neutral' };
	}

	onSelect(id: number | null): void {
		this.selectedId.set(id);
	}

	onPageChange(event: EduPaginatorPageEvent): void {
		this.pageSize.set(event.rows);
		this.pageIndex.set(event.page);
	}
}
