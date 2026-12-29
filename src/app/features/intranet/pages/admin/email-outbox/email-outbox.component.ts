import {
	ChangeDetectionStrategy,
	Component,
	DestroyRef,
	OnInit,
	computed,
	inject,
	signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { StatsSkeletonComponent, TableSkeletonComponent } from '@intranet-shared/components';
import {
	ConclusionBlockComponent,
	DetailPanelComponent,
	EmptyCardComponent,
	ErrorStateComponent,
	ListCardComponent,
	ListDetailComponent,
	PageContainerComponent,
} from '@shared/components';
import type { SkeletonColumnDef } from '@intranet-shared/components';
import { formatDateLimaIso } from '@core/helpers';
import { CorrelationIdPillComponent } from '@intranet-shared/components';
import { ExcelService } from '@core/services/excel';
import { environment } from '@config/environment';
import {
	EmailHubService,
	EmailDeferFailBannerComponent,
	BlacklistEntryCreatedEvent,
	CandidatoBlacklistDetectadoEvent,
	TipoFalloLabelPipe,
} from '@features/intranet/pages/admin/email-outbox-shared';

import { HubContextBannerComponent, readHubContext } from '../hub-context-shared';
import { EmailOutboxDataFacade, EmailOutboxDeleteFacade, EmailOutboxUiFacade } from './services';
import { EmailOutboxStatsComponent } from './components/email-outbox-stats/email-outbox-stats.component';
import { EmailOutboxFiltersComponent } from './components/email-outbox-filters/email-outbox-filters.component';
import { EmailOutboxExportDrawerComponent } from './components/email-outbox-export-drawer/email-outbox-export-drawer.component';
import { EmailOutboxChartComponent } from './components/email-outbox-chart/email-outbox-chart.component';
import { ThrottleStatusWidgetComponent } from './components/throttle-status-widget/throttle-status-widget.component';
import { DeferFailStatusWidgetComponent } from './components/defer-fail-status-widget/defer-fail-status-widget.component';

import { EmailOutboxLista } from '@data/models';
import { esPermanente } from './models/tipo-fallo.models';
import { inboxChip, inboxDetailRows, inboxEstadoLabel, inboxMeta, inboxTipoLabel } from './utils/inbox-row';
import { buildInboxConclusion } from './utils/inbox-conclusion';
import { EduButton, EduConfirmationService, EduConfirmDialog, EduDialog, EduDrawer, EduMessageService, EduPaginator, EduSelect, EduTag, EduToast } from '@edu-ui';
import type { EduPaginatorPageEvent } from '@edu-ui';

@Component({
	selector: 'app-email-outbox',
	standalone: true,
	imports: [DecimalPipe, FormsModule, EduConfirmDialog, EduDrawer, EduDialog, EduSelect, EduButton, EduTag, EduToast, StatsSkeletonComponent, TableSkeletonComponent, EmailOutboxStatsComponent, EmailOutboxFiltersComponent, EmailOutboxExportDrawerComponent, EmailOutboxChartComponent, ThrottleStatusWidgetComponent, DeferFailStatusWidgetComponent, EmailDeferFailBannerComponent, CorrelationIdPillComponent, HubContextBannerComponent, ErrorStateComponent, ConclusionBlockComponent, TipoFalloLabelPipe, RouterLink, EduPaginator, PageContainerComponent, ListDetailComponent, ListCardComponent, DetailPanelComponent, EmptyCardComponent],
	providers: [EduMessageService, EduConfirmationService],
	templateUrl: './email-outbox.component.html',
	styleUrl: './email-outbox.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmailOutboxComponent implements OnInit {
	// #region Dependencias
	private dataFacade = inject(EmailOutboxDataFacade);
	private uiFacade = inject(EmailOutboxUiFacade);
	private excelService = inject(ExcelService);
	private route = inject(ActivatedRoute);
	private router = inject(Router);
	private destroyRef = inject(DestroyRef);
	private hub = inject(EmailHubService);
	private messageService = inject(EduMessageService);
	private confirmationService = inject(EduConfirmationService);
	private deleteFacade = inject(EmailOutboxDeleteFacade);
	// #endregion

	// #region Estado
	readonly vm = this.dataFacade.vm;
	readonly skeletonColumns: SkeletonColumnDef[] = [
		{ width: 'flex', cellType: 'text-subtitle' },
		{ width: '110px', cellType: 'badge' }];
	readonly pageSizeOptions = [10, 25, 50, 100];
	readonly esPermanente = esPermanente;
	readonly throttleWidgetEnabled = environment.features.emailOutboxThrottleWidget;
	readonly deferFailWidgetEnabled = environment.features.emailOutboxDeferFailWidget;
	readonly deferAlertsEnabled = environment.features.emailDeferAlerts;

	/** Con fallidos sin filtrar, verlos es la acción principal. */
	readonly showFailedAction = computed(() => this.conclusion().hasFailed && this.vm().filterEstado !== 'FAILED');
	readonly conclusion = computed(() => {
		const vm = this.vm();
		return buildInboxConclusion({
			stats: vm.estadisticas,
			trend: vm.tendencias,
			ready: vm.statsReady,
			loading: vm.loading,
			failed: !!vm.error,
			hasDateFilter: !!(vm.filterDesde || vm.filterHasta),
			today: formatDateLimaIso(),
		});
	});

	readonly rows = computed(() =>
		this.vm().items.map((item) => ({ item, meta: inboxMeta(item), chip: inboxChip(item) })),
	);
	/** Fila elegida en la lista; en dos columnas la primera se muestra de entrada. */
	readonly selectedRowId = signal<number | null>(null);
	private readonly narrow = window.matchMedia?.('(max-width: 900px)').matches ?? false;
	readonly selected = computed(() => {
		const items = this.vm().items;
		return items.find((i) => i.id === this.selectedRowId()) ?? (this.narrow ? null : (items[0] ?? null));
	});
	readonly detailRows = computed(() => {
		const item = this.selected();
		return item ? inboxDetailRows(item) : [];
	});

	selectedSender: string | null = null;
	readonly hubFiltered = signal(false);
	readonly hubFilterMessage = signal('');

	get senderOptions(): { label: string; value: string }[] {
		const status = this.vm().throttleStatus;
		if (!status) return [];
		return status.senders.map((s) => ({ label: s.address, value: s.address }));
	}
	// #endregion

	// #region Lifecycle
	constructor() {
		const hubCtx = readHubContext(this.route);
		if (hubCtx.fromHub && hubCtx.level) {
			const estado = hubCtx.level === 'critical' ? 'FAILED' : 'PENDING';
			this.dataFacade.onFilterEstadoChange(estado);
			this.hubFiltered.set(true);
			this.hubFilterMessage.set(`Filtrado desde el hub — mostrando correos ${estado === 'FAILED' ? 'fallidos' : 'pendientes'}`);
		}

		this.route.queryParamMap
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe((params) => {
				this.dataFacade.setFilterCorrelationId(params.get('correlationId'));
			});

		this.dataFacade.loadData();
		this.dataFacade.initOverviewWidget();
		if (this.throttleWidgetEnabled) {
			this.dataFacade.initThrottleWidget();
		}
		if (this.deferFailWidgetEnabled) {
			this.dataFacade.initDeferFailWidget();
		}
	}

	ngOnInit(): void {
		// Plan 38 Chat 6 — toasts ante eventos del hub. El banner B9 cross-páginas
		// (Plan 39 Chat D) consume su propia data desde EmailMonitoreoFacade — acá
		// solo escuchamos para mostrar mensajes específicos de bandeja admin.
		if (!this.deferAlertsEnabled) return;

		this.hub.blacklistEntryCreated$
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe((evt) => this.onBlacklistEntryCreated(evt));

		this.hub.candidatoBlacklistDetectado$
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe((evt) => this.onCandidatoDetectado(evt));
	}
	// #endregion

	// #region SignalR EmailHub toasts (Plan 38 Chat 6)
	private onBlacklistEntryCreated(evt: BlacklistEntryCreatedEvent): void {
		this.messageService.add({
			key: 'email-outbox-alerts',
			severity: 'warn',
			summary: 'Bloqueo automático',
			detail: `${evt.correoEnmascarado} agregado a la blacklist (${evt.motivo}).`,
			life: 8000,
		});
	}

	private onCandidatoDetectado(evt: CandidatoBlacklistDetectadoEvent): void {
		this.messageService.add({
			key: 'email-outbox-alerts',
			severity: 'info',
			summary: 'Candidato a blacklist',
			detail: `${evt.correoEnmascarado} acumula ${evt.hitsActuales}/${evt.thresholdHits} hits.`,
			life: 6000,
		});
	}
	// #endregion

	// #region Labels
	readonly estadoLabel = inboxEstadoLabel;
	readonly tipoLabel = inboxTipoLabel;
	// #endregion

	// #region Event handlers
	onRefresh(): void {
		this.dataFacade.refresh();
	}

	onSearchChange(term: string): void {
		this.dataFacade.onSearchChange(term);
	}

	onFilterTipoChange(tipo: string | null): void {
		this.dataFacade.onFilterTipoChange(tipo);
	}

	onFilterEstadoChange(estado: string | null): void {
		this.dataFacade.onFilterEstadoChange(estado);
	}

	onFilterTipoFalloChange(tipoFallo: string | null): void {
		this.dataFacade.onFilterTipoFalloChange(tipoFallo);
	}

	onFilterLastSmtpCodeChange(code: string | null): void {
		this.dataFacade.onFilterLastSmtpCodeChange(code);
	}

	onFilterCorrelationIdChange(correlationId: string | null): void {
		this.dataFacade.onFilterCorrelationIdChange(correlationId);
	}

	onFilterDesdeChange(desde: string | null): void {
		this.dataFacade.onFilterDesdeChange(desde);
	}

	onFilterHastaChange(hasta: string | null): void {
		this.dataFacade.onFilterHastaChange(hasta);
	}

	onClearFilters(): void {
		this.dataFacade.clearFilters();
		this.hubFiltered.set(false);
	}

	clearHubFilter(): void {
		this.onClearFilters();
	}

	onPageChange(event: EduPaginatorPageEvent): void {
		this.dataFacade.loadPage(event.page + 1, event.rows);
	}

	onViewDetail(item: EmailOutboxLista): void {
		this.uiFacade.openDetail(item);
	}

	onRetry(item: EmailOutboxLista): void {
		this.uiFacade.reintentar(item);
	}

	onDelete(item: EmailOutboxLista): void {
		this.confirmationService.confirm({
			header: 'Eliminar correo',
			message: `¿Eliminar el correo a "${item.destinatario}"? Se borra de la bandeja y su historial de intentos. No se puede deshacer.`,
			acceptLabel: 'Eliminar', rejectLabel: 'Cancelar',
			acceptButtonStyleClass: 'p-button-danger', rejectButtonStyleClass: 'p-button-text',
			icon: 'pi pi-exclamation-triangle',
			accept: () => this.deleteFacade.eliminar(item),
		});
	}

	onExportCaso(item: EmailOutboxLista): void {
		this.uiFacade.openExportDrawer(item);
	}

	onExportDrawerVisibleChange(visible: boolean): void {
		if (!visible) this.uiFacade.closeExportDrawer();
	}

	onDrawerVisibleChange(visible: boolean): void {
		if (!visible) {
			this.uiFacade.closeDrawer();
		}
	}

	onOpenManualRetry(): void {
		this.selectedSender = null;
		this.uiFacade.openManualRetryDialog();
		if (this.throttleWidgetEnabled) {
			this.dataFacade.loadThrottleStatus();
		}
	}

	onConfirmManualRetry(): void {
		this.uiFacade.confirmManualRetry(this.selectedSender ?? undefined);
	}

	onCloseManualRetryDialog(): void {
		this.uiFacade.closeManualRetryDialog();
	}

	onThrottleRefresh(): void {
		this.dataFacade.loadThrottleStatus();
	}

	onThrottleAutoRefreshChange(enabled: boolean): void {
		this.dataFacade.setThrottleAutoRefresh(enabled);
	}

	onThrottleCollapsedChange(collapsed: boolean): void {
		this.dataFacade.setThrottleCollapsed(collapsed);
	}

	onDeferFailRefresh(): void {
		this.dataFacade.loadDeferFailStatus();
	}

	onDeferFailAutoRefreshChange(enabled: boolean): void {
		this.dataFacade.setDeferFailAutoRefresh(enabled);
	}

	onDeferFailCollapsedChange(collapsed: boolean): void {
		this.dataFacade.setDeferFailCollapsed(collapsed);
	}

	onOverviewCollapsedChange(collapsed: boolean): void {
		this.dataFacade.setOverviewCollapsed(collapsed);
	}

	/**
	 * Plan 37 Chat 3 — cross-link desde el widget defer-fail a "Eventos defer".
	 * Pasa `?desde=hoy` para acotar el timeline al día actual.
	 */
	onDeferFailGoToEvents(): void {
		void this.router.navigate(
			['/intranet/admin/monitoreo/correos/defer-events'],
			{ queryParams: { desde: 'hoy' } },
		);
	}

	async onExportExcel(): Promise<void> {
		const items = this.vm().items;
		await this.excelService.exportToXlsx({
			sheetName: 'Correos',
			fileName: `email-outbox-${new Date().toISOString().split('T')[0]}.xlsx`,
			columns: [
				{ header: 'ID', key: 'id', width: 10 },
				{ header: 'Tipo', key: 'tipo', width: 25 },
				{ header: 'Estado', key: 'estado', width: 15 },
				{ header: 'Tipo de fallo', key: 'tipoFallo', width: 25 },
				{ header: 'Destinatario', key: 'destinatario', width: 35 },
				{ header: 'Asunto', key: 'asunto', width: 40 },
				{ header: 'Intentos', key: 'intentos', width: 10 },
				{ header: 'Último Error', key: 'ultimoError', width: 40 },
				{ header: 'Fecha Envío', key: 'fechaEnvio', width: 20 },
				{ header: 'Registrado por', key: 'usuarioReg', width: 20 },
				{ header: 'Fecha Registro', key: 'fechaReg', width: 20 }],
			data: items.map((i) => ({
				id: i.id,
				tipo: i.tipo,
				estado: i.estado,
				tipoFallo: i.tipoFallo ?? '',
				destinatario: i.destinatario,
				asunto: i.asunto,
				intentos: `${i.intentos}/${i.maxIntentos}`,
				ultimoError: i.ultimoError ?? '',
				fechaEnvio: i.fechaEnvio ?? '',
				usuarioReg: i.usuarioReg,
				fechaReg: i.fechaReg,
			})),
		});
	}
	// #endregion
}
