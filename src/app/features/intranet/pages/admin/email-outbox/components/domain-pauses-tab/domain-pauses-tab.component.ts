import { escapeCsvCell } from '@core/helpers';
import {
	ChangeDetectionStrategy,
	Component,
	OnInit,
	computed,
	inject,
	signal,
} from '@angular/core';
import { formatDate } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { TableSkeletonComponent, type SkeletonColumnDef } from '@intranet-shared/components';
import {
	CrearEmailDomainPauseDto,
	DomainPauseDurationHours,
	DomainPauseMotivo,
	EMAIL_DOMAIN_PAUSE_MOTIVOS,
	EmailDomainPauseFiltroEstado,
	EmailDomainPauseListaDto,
} from '@data/models';

import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import {
	ConclusionBlockComponent,
	DetailPanelComponent,
	EmptyCardComponent,
	ListCardComponent,
	ListDetailComponent,
	PageContainerComponent,
	type DetailRow,
} from '@shared/components';
import { createClientPaging } from '@shared/utils';

import {
	HubContextBannerComponent,
	readHubContext,
} from '@features/intranet/pages/admin/hub-context-shared';
import {
	EmailDomainPauseCrudFacade,
	EmailDomainPauseDataFacade,
	EmailDomainPauseUiFacade,
} from '../../services';
import { buildDomainPausesConclusion } from './domain-pauses.conclusion';
import { DomainPausesAddDialogComponent } from '../domain-pauses-add-dialog/domain-pauses-add-dialog.component';
import { DomainBlockedAlertBannerComponent } from '../domain-blocked-alert-banner/domain-blocked-alert-banner.component';
import {
	EduConfirmationService,
	EduConfirmDialog,
	EduInputText,
	EduPaginator,
	EduSelect,
} from '@edu-ui';

interface SelectOption<T> {
	label: string;
	value: T;
}

const MOTIVO_LABELS: Record<DomainPauseMotivo, string> = {
	DEFER_BURST: 'Muchos retrasos seguidos',
	DOMAIN_BLOCKED_NDR: 'Bloqueo del proveedor',
	MANUAL: 'Pausa manual',
};

const MOTIVO_OPTIONS: SelectOption<DomainPauseMotivo>[] = EMAIL_DOMAIN_PAUSE_MOTIVOS.map((m) => ({
	label: MOTIVO_LABELS[m],
	value: m,
}));

const ESTADO_OPTIONS: SelectOption<EmailDomainPauseFiltroEstado>[] = [
	{ label: 'Activas', value: 'activa' },
	{ label: 'Liberadas', value: 'liberada' },
];

@Component({
	selector: 'app-domain-pauses-tab',
	standalone: true,
	imports: [
		ConclusionBlockComponent,
		DetailPanelComponent,
		EmptyCardComponent,
		ListCardComponent,
		ListDetailComponent,
		PageContainerComponent,
		EduPaginator,
		RouterLink,
		FormsModule,
		EduInputText,
		EduSelect,
		EduConfirmDialog,
		TableSkeletonComponent,
		DomainPausesAddDialogComponent,
		DomainBlockedAlertBannerComponent,
		HubContextBannerComponent,
	],
	providers: [EduConfirmationService],
	templateUrl: './domain-pauses-tab.component.html',
	styleUrl: './domain-pauses-tab.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DomainPausesTabComponent implements OnInit {
	private readonly dataFacade = inject(EmailDomainPauseDataFacade);
	private readonly crudFacade = inject(EmailDomainPauseCrudFacade);
	private readonly uiFacade = inject(EmailDomainPauseUiFacade);
	private readonly confirmationService = inject(EduConfirmationService);
	private readonly route = inject(ActivatedRoute);
	private readonly router = inject(Router);

	readonly vm = this.dataFacade.vm;
	readonly skeletonColumns: SkeletonColumnDef[] = [
		{ width: 'flex', cellType: 'text-subtitle' },
		{ width: '110px', cellType: 'badge' }];
	readonly estadoOptions = ESTADO_OPTIONS;
	readonly motivoOptions = MOTIVO_OPTIONS;
	readonly conclusion = computed(() => {
		const vm = this.vm();
		return buildDomainPausesConclusion({
			pauses: vm.allItems,
			ready: vm.tableReady,
			loading: vm.loading,
			failed: vm.failed,
		});
	});
	readonly hubFiltered = signal(false);
	readonly hubFilterMessage = signal('');

	// #region Lista y detalle
	readonly paging = createClientPaging(computed(() => this.vm().items));
	/** Fila elegida; en dos columnas la primera de la página se muestra de entrada. */
	readonly selectedId = signal<number | null>(null);
	private readonly narrow = window.matchMedia?.('(max-width: 900px)').matches ?? false;
	readonly selected = computed(() => {
		const items = this.paging.value();
		return items.find((i) => i.id === this.selectedId()) ?? (this.narrow ? null : (items[0] ?? null));
	});
	readonly detailRows = computed<DetailRow[]>(() => {
		const item = this.selected();
		if (!item) return [];
		return [
			{ label: 'Motivo', value: MOTIVO_LABELS[item.motivo] ?? item.motivo },
			{ label: 'Eventos', value: item.triggerEventCount },
			{ label: 'Pausado hasta', value: this.dateOf(item.pausedUntil) },
			{ label: 'Estado', value: item.estado ? 'Activa' : 'Liberada' },
			{ label: 'Observación', value: item.observacion || null },
			{ label: 'Registrado', value: [this.dateOf(item.fechaReg), item.usuarioReg].filter(Boolean).join(' · ') },
		];
	});

	metaOf(item: EmailDomainPauseListaDto): string {
		const until = this.dateOf(item.pausedUntil);
		const events = `${item.triggerEventCount} ${item.triggerEventCount === 1 ? 'evento' : 'eventos'}`;
		return [MOTIVO_LABELS[item.motivo] ?? item.motivo, events, until ? `hasta ${until}` : null].filter(Boolean).join(' · ');
	}

	private dateOf(value: string | null): string | null {
		return value ? formatDate(value, 'dd/MM/yyyy HH:mm', 'en-US') : null;
	}

	goToDeferEvents(): void {
		void this.router.navigate(['/intranet/admin/monitoreo/correos/defer-events']);
	}
	// #endregion

	ngOnInit(): void {
		const hubCtx = readHubContext(this.route);
		if (hubCtx.fromHub && hubCtx.level) {
			this.hubFiltered.set(true);
			this.hubFilterMessage.set('Filtrado desde el hub — mostrando pausas activas');
		}

		this.dataFacade.loadData();
	}

	onSearchChange(term: string): void {
		this.dataFacade.onSearchChange(term);
	}

	onFilterMotivoChange(value: DomainPauseMotivo | null): void {
		this.dataFacade.onFilterMotivoChange(value);
	}

	onFilterEstadoChange(value: EmailDomainPauseFiltroEstado | null): void {
		this.dataFacade.onFilterEstadoChange(value);
	}

	onClearFiltros(): void {
		this.dataFacade.clearFiltros();
		this.hubFiltered.set(false);
	}

	clearHubFilter(): void {
		this.onClearFiltros();
	}

	onRefresh(): void {
		this.dataFacade.refresh();
	}

	onRelease(item: EmailDomainPauseListaDto): void {
		this.confirmationService.confirm({
			header: 'Liberar pausa',
			message: `¿Liberar la pausa de "${item.dominio}"? Los envíos se reanudarán inmediatamente.`,
			acceptLabel: 'Liberar',
			rejectLabel: 'Cancelar',
			acceptButtonStyleClass: 'p-button-warning',
			rejectButtonStyleClass: 'p-button-text',
			icon: 'pi pi-exclamation-triangle',
			accept: () => this.crudFacade.release(item),
		});
	}

	onOpenAddDialog(): void {
		this.uiFacade.openAddDialog();
	}

	onDialogVisibleChange(visible: boolean): void {
		if (!visible) this.uiFacade.closeDialog();
	}

	onDialogDominioChange(value: string): void {
		this.dataFacade.updateFormDominio(value);
	}

	onDialogDurationChange(value: DomainPauseDurationHours): void {
		this.dataFacade.updateFormDuration(value);
	}

	onDialogObservacionChange(value: string): void {
		this.dataFacade.updateFormObservacion(value);
	}

	onDialogConfirm(request: CrearEmailDomainPauseDto): void {
		this.crudFacade.addManual(request);
	}

	onDialogCancel(): void {
		this.uiFacade.closeDialog();
	}

	onExportCsv(): void {
		const items = this.vm().items;
		if (items.length === 0) return;

		const rows = [
			[
				'id',
				'dominio',
				'motivo',
				'triggerEventCount',
				'estado',
				'pausedUntil',
				'observacion',
				'fechaReg',
				'usuarioReg',
			].join(','),
			...items.map((e) =>
				[
					e.id,
					e.dominio,
					e.motivo,
					e.triggerEventCount,
					e.estado ? 'Activa' : 'Liberada',
					e.pausedUntil,
					(e.observacion ?? '').replace(/[\r\n]/g, ' '),
					e.fechaReg,
					e.usuarioReg,
				]
					.map((v) => escapeCsvCell(v, { alwaysQuote: true }))
					.join(','),
			),
		];
		const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `domain-pauses-${Date.now()}.csv`;
		a.click();
		URL.revokeObjectURL(url);
	}
}
