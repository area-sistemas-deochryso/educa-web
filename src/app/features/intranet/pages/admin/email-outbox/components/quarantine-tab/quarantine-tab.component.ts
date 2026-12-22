import { escapeCsvCell } from '@core/helpers';
import {
	ChangeDetectionStrategy,
	Component,
	computed,
	OnInit,
	inject,
	signal,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';

import { MiniSparklineComponent, TableSkeletonComponent } from '@intranet-shared/components';
import type { SkeletonColumnDef } from '@intranet-shared/components';
import {
	ConclusionBlockComponent,
	EmptyCardComponent,
	ListDetailComponent,
	PageContainerComponent,
} from '@shared/components';
import {
	CrearEmailQuarantineDto,
	EMAIL_QUARANTINE_MOTIVOS,
	EmailQuarantineFiltroEstado,
	EmailQuarantineListaDto,
	QuarantineDurationHours,
	QuarantineMotivo,
} from '@data/models';

import { ActivatedRoute } from '@angular/router';

import { HubContextBannerComponent, readHubContext } from '@features/intranet/pages/admin/hub-context-shared';
import {
	EmailQuarantineCrudFacade,
	EmailQuarantineDataFacade,
	EmailQuarantineUiFacade,
} from '../../services';
import { trendSummary, TrendSummary } from '../../utils/trend-summary';
import { buildQuarantineConclusion } from './quarantine-conclusion';
import { QuarantineListComponent } from '../quarantine-list/quarantine-list.component';
import { QuarantineAddDialogComponent } from '../quarantine-add-dialog/quarantine-add-dialog.component';
import { QuarantineDetailDrawerComponent } from '../quarantine-detail-drawer/quarantine-detail-drawer.component';
import { DomainBlockedAlertBannerComponent } from '../domain-blocked-alert-banner/domain-blocked-alert-banner.component';
import { EduConfirmationService, EduConfirmDialog } from '@edu-ui';
import type { EduPaginatorPageEvent } from '@edu-ui';
interface SelectOption<T> {
	label: string;
	value: T;
}

const ESTADO_OPTIONS: SelectOption<EmailQuarantineFiltroEstado>[] = [
	{ label: 'Activas', value: 'activa' },
	{ label: 'Liberadas', value: 'liberada' },
	{ label: 'Todas', value: 'todas' }];

const MOTIVO_LABELS: Record<QuarantineMotivo, string> = {
	MAILBOX_FULL: 'Buzón lleno (4.2.2)',
	SOFT_BOUNCE_REPEATED: 'Soft-bounce repetido',
	DELAY_72H: 'Retraso > 72h',
	MANUAL: 'Cuarentena manual',
};
const MOTIVO_OPTIONS: SelectOption<QuarantineMotivo>[] = EMAIL_QUARANTINE_MOTIVOS.map(
	(m) => ({ label: MOTIVO_LABELS[m], value: m }),
);

@Component({
	selector: 'app-quarantine-tab',
	standalone: true,
	imports: [
		DecimalPipe,
		EduConfirmDialog,
		TableSkeletonComponent,
		MiniSparklineComponent,
		QuarantineListComponent,
		QuarantineAddDialogComponent,
		QuarantineDetailDrawerComponent,
		ConclusionBlockComponent,
		ListDetailComponent,
		PageContainerComponent,
		EmptyCardComponent,
		DomainBlockedAlertBannerComponent,
		HubContextBannerComponent],
	providers: [EduConfirmationService],
	templateUrl: './quarantine-tab.component.html',
	styleUrl: './quarantine-tab.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuarantineTabComponent implements OnInit {
	private readonly dataFacade = inject(EmailQuarantineDataFacade);
	private readonly crudFacade = inject(EmailQuarantineCrudFacade);
	private readonly uiFacade = inject(EmailQuarantineUiFacade);
	private readonly confirmationService = inject(EduConfirmationService);
	private readonly route = inject(ActivatedRoute);

	readonly vm = this.dataFacade.vm;
	readonly skeletonColumns: SkeletonColumnDef[] = [{ width: 'flex', cellType: 'text-subtitle' }];
	readonly estadoOptions = ESTADO_OPTIONS;
	readonly motivoOptions = MOTIVO_OPTIONS;

	readonly trendNumbers = computed(() => this.vm().trend.map((t) => t.count));
	readonly trendSummaryValue = computed<TrendSummary>(() => trendSummary(this.trendNumbers()));
	readonly conclusion = computed(() => {
		const vm = this.vm();
		return buildQuarantineConclusion({
			loading: vm.loading || !vm.tableReady,
			failed: vm.loadFailed,
			estadisticas: vm.estadisticas,
			filterEstado: vm.filterEstado,
			narrowed: !!vm.searchTerm || !!vm.filterMotivo,
			items: vm.items,
			now: new Date(),
		});
	});
	private readonly filtersToggled = signal(false);
	/** El motivo aplicado mantiene visibles los filtros extra. */
	readonly showFilters = computed(() => this.filtersToggled() || !!this.vm().filterMotivo);
	/** Nada que listar y sin filtros del usuario: la tarjeta vacía reemplaza lista y detalle. */
	readonly isEmpty = computed(() => {
		const vm = this.vm();
		const unfiltered = !vm.searchTerm && !vm.filterMotivo && vm.filterEstado !== 'liberada';
		return vm.tableReady && !vm.loading && vm.items.length === 0 && unfiltered;
	});
	readonly hubFiltered = signal(false);
	readonly hubFilterMessage = signal('');

	ngOnInit(): void {
		const hubCtx = readHubContext(this.route);
		if (hubCtx.fromHub && hubCtx.level) {
			this.dataFacade.onFilterEstadoChange('activa');
			this.hubFiltered.set(true);
			this.hubFilterMessage.set('Filtrado desde el hub — mostrando cuarentenas activas');
		}

		this.dataFacade.loadData();
		this.dataFacade.loadTrend();
	}

	onSearchChange(term: string): void {
		this.dataFacade.onSearchChange(term);
	}

	onFilterEstadoChange(value: EmailQuarantineFiltroEstado | null): void {
		this.dataFacade.onFilterEstadoChange(value);
	}

	onFilterMotivoChange(value: QuarantineMotivo | null): void {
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

	onPageChange(event: EduPaginatorPageEvent): void {
		const page = event.page + 1;
		if (page === this.vm().page && event.rows === this.vm().pageSize) return;
		this.dataFacade.loadPage(page, event.rows);
	}

	onViewDetail(item: EmailQuarantineListaDto): void {
		this.uiFacade.openDetailDrawer(item);
	}

	onRelease(item: EmailQuarantineListaDto): void {
		this.confirmationService.confirm({
			header: 'Liberar cuarentena',
			message: `¿Seguro que quieres liberar la cuarentena de "${item.destinatario}"?`,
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

	onDialogDestinatarioChange(value: string): void {
		this.dataFacade.updateFormDestinatario(value);
	}

	onDialogDurationChange(value: QuarantineDurationHours): void {
		this.dataFacade.updateFormDuration(value);
	}

	onDialogObservacionChange(value: string): void {
		this.dataFacade.updateFormObservacion(value);
	}

	onDialogConfirm(request: CrearEmailQuarantineDto): void {
		this.crudFacade.addManual(request);
	}

	onDialogCancel(): void {
		this.uiFacade.closeDialog();
	}

	onDrawerClose(): void {
		this.uiFacade.closeDetailDrawer();
	}

	onDrawerRelease(item: EmailQuarantineListaDto): void {
		this.onRelease(item);
	}

	onConclusionAction(): void {
		const { action, next } = this.conclusion();
		if (action === 'retry') this.onRefresh();
		if (action === 'only-active') this.onFilterEstadoChange('activa');
		if (action === 'open-next' && next) this.onViewDetail(next);
	}

	onExportCsv(): void {
		const items = this.vm().items;
		if (items.length === 0) return;

		const rows = [
			['id', 'destinatario', 'motivo', 'quarantineCount', 'estado', 'retryAfter', 'observacion', 'fechaReg', 'usuarioReg'].join(','),
			...items.map((e) =>
				[
					e.id,
					e.destinatario,
					e.motivo,
					e.quarantineCount,
					e.estado ? 'Activa' : 'Liberada',
					e.retryAfter,
					(e.observacion ?? '').replace(/[\r\n]/g, ' '),
					e.fechaReg,
					e.usuarioReg]
					.map((v) => escapeCsvCell(v, { alwaysQuote: true }))
					.join(','),
			)];
		const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `quarantine-${Date.now()}.csv`;
		a.click();
		URL.revokeObjectURL(url);
	}
}
