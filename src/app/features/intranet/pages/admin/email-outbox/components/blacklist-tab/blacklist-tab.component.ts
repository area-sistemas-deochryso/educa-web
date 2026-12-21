import {
	ChangeDetectionStrategy,
	Component,
	computed,
	DestroyRef,
	OnInit,
	inject,
	signal,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { MiniSparklineComponent, TableSkeletonComponent } from '@intranet-shared/components';
import type { SkeletonColumnDef } from '@intranet-shared/components';
import {
	ConclusionBlockComponent,
	EmptyCardComponent,
	ListDetailComponent,
	PageContainerComponent,
} from '@shared/components';
import { environment } from '@config/environment';
import {
	EmailHubService,
	EmailDeferFailBannerComponent,
	BlacklistEntryCreatedEvent,
	CandidatoBlacklistDetectadoEvent,
} from '@features/intranet/pages/admin/email-outbox-shared';
import {
	CrearBlacklistRequest,
	EmailBlacklistEntry,
	EmailBlacklistFiltroEstado,
	EmailBlacklistMotivo,
} from '@data/models';

import { HubContextBannerComponent, readHubContext } from '@features/intranet/pages/admin/hub-context-shared';
import {
	BlacklistCrudFacade,
	BlacklistDataFacade,
	BlacklistUiFacade,
} from '../../services';
import { trendSummary, TrendSummary } from '../../utils/trend-summary';
import { buildBlacklistConclusion } from './blacklist-conclusion';
import { buildBlacklistCsv } from './blacklist-csv';
import { BlacklistListComponent } from '../blacklist-list/blacklist-list.component';
import { BlacklistAddDialogComponent } from '../blacklist-add-dialog/blacklist-add-dialog.component';
import { BlacklistDetailDrawerComponent } from '../blacklist-detail-drawer/blacklist-detail-drawer.component';
import { EduButton, EduConfirmationService, EduConfirmDialog, EduDialog, EduMessageService, EduTextarea, EduToast } from '@edu-ui';
import type { EduPaginatorPageEvent } from '@edu-ui';
interface SelectOption<T> {
	label: string;
	value: T;
}

const ESTADO_OPTIONS: SelectOption<EmailBlacklistFiltroEstado>[] = [
	{ label: 'Activa', value: 'activa' },
	{ label: 'Despejada', value: 'inactiva' }];

const MOTIVO_OPTIONS: SelectOption<EmailBlacklistMotivo>[] = [
	{ label: 'Bounce permanente 5.x.x', value: 'BOUNCE_5XX' },
	{ label: 'Buzón lleno crónico (4.2.2)', value: 'BOUNCE_MAILBOX_FULL' },
	{ label: 'Bloqueo manual', value: 'MANUAL' },
	{ label: 'Carga masiva', value: 'BULK_IMPORT' },
	{ label: 'Formato inválido', value: 'FORMAT_INVALID' }];

/**
 * Plan 38 Chat 5 — Smart container del tab "Blacklist".
 *
 * Orquesta filtros + lista + detalle + dialog. Lee `?correo=...&action=add`
 * del query param para prefill del dialog (cross-link Plan 39 Chat C).
 */
@Component({
	selector: 'app-blacklist-tab',
	standalone: true,
	imports: [
		DecimalPipe,
		FormsModule,
		EduButton,
		EduTextarea,
		EduToast,
		EduConfirmDialog,
		EduDialog,
		TableSkeletonComponent,
		MiniSparklineComponent,
		EmailDeferFailBannerComponent,
		BlacklistListComponent,
		BlacklistAddDialogComponent,
		BlacklistDetailDrawerComponent,
		ConclusionBlockComponent,
		ListDetailComponent,
		PageContainerComponent,
		EmptyCardComponent,
		HubContextBannerComponent],
	providers: [EduConfirmationService, EduMessageService],
	templateUrl: './blacklist-tab.component.html',
	styleUrl: './blacklist-tab.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BlacklistTabComponent implements OnInit {
	// #region Dependencias
	private readonly dataFacade = inject(BlacklistDataFacade);
	private readonly crudFacade = inject(BlacklistCrudFacade);
	private readonly uiFacade = inject(BlacklistUiFacade);
	private readonly route = inject(ActivatedRoute);
	private readonly destroyRef = inject(DestroyRef);
	private readonly confirmationService = inject(EduConfirmationService);
	private readonly hub = inject(EmailHubService);
	private readonly messageService = inject(EduMessageService);
	// #endregion

	// #region Estado
	readonly vm = this.dataFacade.vm;
	readonly skeletonColumns: SkeletonColumnDef[] = [{ width: 'flex', cellType: 'text-subtitle' }];
	readonly estadoOptions = ESTADO_OPTIONS;
	readonly motivoOptions = MOTIVO_OPTIONS;
	readonly deferAlertsEnabled = environment.features.emailDeferAlerts;

	readonly unblockDialogVisible = signal(false);
	readonly unblockMotivo = signal('');
	private unblockTarget: EmailBlacklistEntry | null = null;

	readonly MIN_MOTIVO_LENGTH = 20;

	readonly trendNumbers = computed(() => this.vm().trend.map((t) => t.count));
	readonly trendSummaryValue = computed<TrendSummary>(() => trendSummary(this.trendNumbers()));
	readonly conclusion = computed(() => {
		const vm = this.vm();
		return buildBlacklistConclusion({
			loading: vm.loading || !vm.tableReady || (!vm.estadisticas && !this.dataFacade.statsFailed()),
			failed: vm.loadFailed,
			filteredTotal: vm.totalRecords,
			estadisticas: vm.estadisticas,
			filterEstado: vm.filterEstado,
			narrowed: !!vm.searchTerm || !!vm.filterMotivo,
		});
	});
	private readonly filtersToggled = signal(false);
	/** El motivo aplicado mantiene visibles los filtros extra. */
	readonly showFilters = computed(() => this.filtersToggled() || !!this.vm().filterMotivo);
	/** Nada que listar y sin filtros del usuario: la tarjeta vacía reemplaza lista y detalle. */
	readonly isEmpty = computed(() => {
		const vm = this.vm();
		const unfiltered = !vm.searchTerm && !vm.filterMotivo && !vm.filterEstado;
		return vm.tableReady && !vm.loading && vm.items.length === 0 && unfiltered;
	});
	readonly hubFiltered = signal(false);
	readonly hubFilterMessage = signal('');
	// #endregion

	ngOnInit(): void {
		const hubCtx = readHubContext(this.route);
		if (hubCtx.fromHub && hubCtx.level) {
			this.dataFacade.onFilterEstadoChange('activa');
			this.hubFiltered.set(true);
			this.hubFilterMessage.set('Filtrado desde el hub — mostrando entradas activas');
		}

		this.dataFacade.loadData();
		this.dataFacade.loadTrend();
		this.dataFacade.loadStats();

		// Cross-link Plan 39 Chat C: prefill del dialog cuando se navega
		// con `?action=add&correo=...` desde el dashboard.
		this.route.queryParamMap
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe((params) => {
				const action = params.get('action');
				const correo = params.get('correo');
				if (action === 'add' && correo) {
					this.uiFacade.openAddDialog(correo);
				}
			});

		if (!this.deferAlertsEnabled) return;

		this.hub.blacklistEntryCreated$
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe((evt) => this.onBlacklistEntryCreated(evt));

		this.hub.candidatoBlacklistDetectado$
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe((evt) => this.onCandidatoDetectado(evt));
	}

	// #region Search / filtros
	onSearchChange(term: string): void {
		this.dataFacade.onSearchChange(term);
	}

	onFilterEstadoChange(value: EmailBlacklistFiltroEstado | null): void {
		this.dataFacade.onFilterEstadoChange(value);
	}

	onFilterMotivoChange(value: EmailBlacklistMotivo | null): void {
		this.dataFacade.onFilterMotivoChange(value);
	}

	onEstadoSelect(value: string): void {
		this.onFilterEstadoChange(this.estadoOptions.find((o) => o.value === value)?.value ?? null);
	}

	onMotivoSelect(value: string): void {
		this.onFilterMotivoChange(this.motivoOptions.find((o) => o.value === value)?.value ?? null);
	}

	toggleFilters(): void {
		this.filtersToggled.update((open) => !open);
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
	// #endregion

	// #region Tabla
	onPageChange(event: EduPaginatorPageEvent): void {
		const page = event.page + 1;
		if (page === this.vm().page && event.rows === this.vm().pageSize) return;
		this.dataFacade.loadPage(page, event.rows);
	}
	// #endregion

	// #region Detalle
	onViewDetail(item: EmailBlacklistEntry): void {
		this.uiFacade.openDetailDrawer(item);
	}
	// #endregion

	// #region Despejar (con confirm)
	onDespejar(item: EmailBlacklistEntry): void {
		this.confirmationService.confirm({
			header: 'Despejar bloqueo',
			message: `¿Estás seguro de despejar el bloqueo de "${item.correo}"? El correo volverá a recibir intentos de envío.`,
			acceptLabel: 'Despejar',
			rejectLabel: 'Cancelar',
			acceptButtonStyleClass: 'p-button-warning',
			rejectButtonStyleClass: 'p-button-text',
			icon: 'pi pi-exclamation-triangle',
			accept: () => this.crudFacade.despejar(item),
		});
	}
	// #endregion

	// #region Desbloquear (con motivo)
	onUnblock(item: EmailBlacklistEntry): void {
		this.unblockTarget = item;
		this.unblockMotivo.set('');
		this.unblockDialogVisible.set(true);
	}

	onUnblockDialogVisibleChange(visible: boolean): void {
		if (!visible) {
			this.unblockDialogVisible.set(false);
			this.unblockTarget = null;
		}
	}

	onUnblockMotivoChange(value: string): void {
		this.unblockMotivo.set(value);
	}

	onUnblockConfirm(): void {
		if (!this.unblockTarget || this.unblockMotivo().length < this.MIN_MOTIVO_LENGTH) return;
		this.crudFacade.unblock(this.unblockTarget, this.unblockMotivo());
		this.unblockDialogVisible.set(false);
		this.unblockTarget = null;
	}

	onUnblockCancel(): void {
		this.unblockDialogVisible.set(false);
		this.unblockTarget = null;
	}
	// #endregion

	// #region Dialog "Agregar"
	onOpenAddDialog(): void {
		this.uiFacade.openAddDialog();
	}

	onDialogVisibleChange(visible: boolean): void {
		if (!visible) this.uiFacade.closeDialog();
	}

	onDialogCorreoChange(value: string): void {
		this.dataFacade.updateFormCorreo(value);
	}

	onDialogMotivoChange(value: EmailBlacklistMotivo | null): void {
		this.dataFacade.updateFormMotivo(value);
	}

	onDialogObservacionChange(value: string): void {
		this.dataFacade.updateFormObservacion(value);
	}

	onDialogConfirm(request: CrearBlacklistRequest): void {
		this.crudFacade.crear(request);
	}

	onDialogCancel(): void {
		this.uiFacade.closeDialog();
	}
	// #endregion

	// #region Drawer detalle
	onDrawerClose(): void {
		this.uiFacade.closeDetailDrawer();
	}

	onDrawerDespejar(item: EmailBlacklistEntry): void {
		this.onDespejar(item);
	}
	// #endregion

	// #region Export CSV
	onConclusionAction(): void {
		const { action } = this.conclusion();
		if (action === 'retry') this.onRefresh();
		if (action === 'only-active') this.onFilterEstadoChange('activa');
	}

	onExportCsv(): void {
		const items = this.vm().items;
		if (items.length === 0) return;

		const blob = new Blob([buildBlacklistCsv(items)], { type: 'text/csv;charset=utf-8;' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `blacklist-${Date.now()}.csv`;
		a.click();
		URL.revokeObjectURL(url);
	}
	// #endregion

	// #region SignalR toasts
	private onBlacklistEntryCreated(evt: BlacklistEntryCreatedEvent): void {
		this.messageService.add({
			key: 'blacklist-alerts',
			severity: 'warn',
			summary: 'Bloqueo automático',
			detail: `${evt.correoEnmascarado} agregado a la blacklist (${evt.motivo}).`,
			life: 8000,
		});
		this.dataFacade.refresh();
	}

	private onCandidatoDetectado(evt: CandidatoBlacklistDetectadoEvent): void {
		this.messageService.add({
			key: 'blacklist-alerts',
			severity: 'info',
			summary: 'Candidato a blacklist',
			detail: `${evt.correoEnmascarado} acumula ${evt.hitsActuales}/${evt.thresholdHits} hits.`,
			life: 6000,
		});
	}
	// #endregion
}
