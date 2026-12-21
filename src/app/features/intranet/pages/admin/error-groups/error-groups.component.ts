/* eslint-disable max-lines -- Razón: ya excedía el límite (367 líneas) antes de Plan 81 F4; la
   deuda de tamaño es preexistente (kanban + tabla + eventos + heatmap + trend en un componente),
   no introducida por el borrado/selección múltiple agregado acá. Split queda fuera de alcance. */
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, effect, inject, signal } from '@angular/core';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { ErrorGroupsViewMode, StorageService } from '@core/services/storage';
import { TableSkeletonComponent } from '@intranet-shared/components/table-skeleton';

import {
	ConclusionBlockComponent,
	DetailPanelComponent,
	EmptyCardComponent,
	ListCardComponent,
	ListDetailComponent,
	PageContainerComponent,
} from '@shared/components';

import { HubContextBannerComponent, readHubContext } from '../hub-context-shared';

import { ChangeGroupStatusDialogComponent } from './components/change-group-status-dialog';
import { ErrorGroupDetailDrawerComponent } from './components/error-group-detail-drawer';
import { ErrorGroupsKanbanBoardComponent } from './components/error-groups-kanban-board';
import { ErrorGroupsViewToggleComponent } from './components/error-groups-view-toggle';
import { ErrorHeatmapComponent } from './components/error-heatmap';
import { ErrorOccurrenceTimelineComponent } from './components/error-occurrence-timeline';
import { ErrorParetoChartComponent } from './components/error-pareto-chart';
import { ErrorPriorityListComponent } from './components/error-priority-list';
import { ErrorOccurrenceDrawerComponent } from './components/error-occurrence-drawer';
import {
	ESTADO_OPTIONS,
	ORIGEN_OPTIONS,
	SEARCH_MAX,
	SEVERIDAD_OPTIONS,
	TABLE_SKELETON_COLUMNS,
	getOrigenIcon,
	getSeveridadSeverity,
} from './config';
import {
	CambiarEstadoErrorGroup,
	ESTADO_TRANSITIONS_MAP,
	ErrorGroupEstado,
	ErrorGroupLista,
	ErrorGroupPareto,
	ErrorGroupSortField,
	ErrorLogCompleto,
	ErrorOrigen,
	ErrorSeveridad,
	OcurrenciaLista,
} from './models';
import {
	ErrorGroupsCrudFacade,
	ErrorGroupsDataFacade,
	ErrorGroupsStore,
	ErrorGroupsUiFacade,
} from './services';
import { buildErrorGroupsConclusion } from './services/error-groups-conclusion';
import { buildGroupBars, groupChip, groupDetailRows, groupMeta, groupTitle } from './services/error-groups-list-view';
import { EduButton, EduCheckbox, EduConfirmDialog, EduConfirmationService, EduDialog, EduInputNumber, EduPaginator, EduSelect, EduTable, EduTag, EduTooltip } from '@edu-ui';
import type { EduPaginatorPageEvent } from '@edu-ui';

@Component({
	selector: 'app-error-groups',
	standalone: true,
	imports: [DatePipe, NgTemplateOutlet, FormsModule, EduButton, EduCheckbox, EduConfirmDialog, EduDialog, EduInputNumber, EduPaginator, EduSelect, EduTable, EduTag, EduTooltip, ErrorOccurrenceTimelineComponent, PageContainerComponent, ConclusionBlockComponent, ListDetailComponent, ListCardComponent, DetailPanelComponent, EmptyCardComponent, ErrorPriorityListComponent, TableSkeletonComponent, ErrorGroupDetailDrawerComponent, ErrorOccurrenceDrawerComponent, ChangeGroupStatusDialogComponent, ErrorGroupsKanbanBoardComponent, ErrorGroupsViewToggleComponent, ErrorHeatmapComponent, ErrorParetoChartComponent, HubContextBannerComponent],
	templateUrl: './error-groups.component.html',
	styleUrl: './error-groups.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
	providers: [EduConfirmationService],
})
export class ErrorGroupsComponent implements OnInit {
	protected readonly store = inject(ErrorGroupsStore);
	private readonly dataFacade = inject(ErrorGroupsDataFacade);
	private readonly crudFacade = inject(ErrorGroupsCrudFacade);
	private readonly uiFacade = inject(ErrorGroupsUiFacade);
	private readonly route = inject(ActivatedRoute);
	private readonly router = inject(Router);
	private readonly destroyRef = inject(DestroyRef);
	private readonly confirmationService = inject(EduConfirmationService);
	private readonly storage = inject(StorageService);

	readonly items = this.store.visibleItems;
	readonly stats = this.store.stats;
	readonly loading = this.store.loading;
	readonly error = this.store.error;
	readonly tableReady = this.store.tableReady;
	readonly filterEstado = this.store.filterEstado;
	readonly filterSeveridad = this.store.filterSeveridad;
	readonly filterOrigen = this.store.filterOrigen;
	readonly searchTerm = this.store.searchTerm;
	readonly hideResolvedIgnored = this.store.hideResolvedIgnored;
	readonly filterOcurrenciasMin = this.store.filterOcurrenciasMin;
	readonly excluirRuido = this.store.excluirRuido;
	readonly excluirNegocio = this.store.excluirNegocio;
	readonly sortField = this.store.sortField;
	readonly sortDireccion = this.store.sortDireccion;
	readonly drawerVisible = this.store.drawerVisible;
	readonly selectedGroup = this.store.selectedGroup;
	readonly selectedDetalle = this.store.selectedDetalle;
	readonly detalleLoading = this.store.detalleLoading;
	readonly ocurrencias = this.store.ocurrencias;
	readonly ocurrenciasLoading = this.store.ocurrenciasLoading;
	readonly ocurrenciasPage = this.store.ocurrenciasPage;
	readonly ocurrenciasPageSize = this.store.ocurrenciasPageSize;
	readonly occurrenceDrawerVisible = this.store.occurrenceDrawerVisible;
	readonly selectedOcurrenciaId = this.store.selectedOcurrenciaId;
	readonly dialogVisible = this.store.dialogVisible;
	readonly dialogGroup = this.store.dialogGroup;
	readonly selectedIds = this.store.selectedIds;
	readonly selectedCount = this.store.selectedCount;
	readonly allSelected = computed(() => {
		const visible = this.items();
		const selected = this.selectedIds();
		return visible.length > 0 && visible.every((g) => selected.has(g.id));
	});
	readonly trendCache = this.store.trendCache;
	readonly trendDialogVisible = this.store.trendDialogVisible;
	readonly trendDialogGroup = this.store.trendDialogGroup;
	readonly trendDialogEntry = computed(() => {
		const g = this.trendDialogGroup();
		return g ? this.trendCache().get(g.id) : undefined;
	});
	readonly trendDialogData = computed<readonly number[]>(() => this.trendDialogEntry()?.data ?? []);
	readonly trendDialogTruncado = computed(() => this.trendDialogEntry()?.truncado ?? false);
	/** Marcadores de arranque de proceso (brief 473, F11) — `null` = no solicitados aún. */
	readonly deployMarkers = computed<readonly number[]>(() => this.store.deployMarkers() ?? []);

	readonly page = this.store.page;
	readonly pageSize = this.store.pageSize;
	readonly totalCount = this.store.totalCount;

	readonly totalRecordsEstimate = computed(() => {
		const total = this.totalCount();
		const items = this.store.items();
		const p = this.page();
		const ps = this.pageSize();
		if (total !== null) return total;
		const offset = (p - 1) * ps;
		return items.length < ps ? offset + items.length : offset + ps + 1;
	});

	readonly paginatorFirst = computed(() => (this.page() - 1) * this.pageSize());

	readonly listFailed = this.store.listFailed;
	private readonly hasFilters = computed(
		() =>
			!!(this.filterEstado() || this.filterSeveridad() || this.filterOrigen() || this.searchTerm()) ||
			this.filterOcurrenciasMin() !== null ||
			this.excluirRuido() ||
			this.excluirNegocio() ||
			this.store.filterOcurrenciaFecha() !== null,
	);
	/** Se deriva de la lista y el total ya cargados; no pide nada extra. */
	readonly conclusion = computed(() =>
		buildErrorGroupsConclusion({
			ready: this.tableReady(),
			loading: this.loading(),
			failed: this.listFailed(),
			items: this.store.items(),
			total: this.totalCount(),
			page: this.page(),
			filtered: this.hasFilters(),
		}),
	);

	/** La lista es la vista principal; las demás quedan en el selector si el usuario las eligió. */
	readonly viewMode = signal<ErrorGroupsViewMode>(
		this.storage.hasErrorGroupsViewModePreference() ? this.storage.getErrorGroupsViewMode() : 'table',
	);
	readonly hubFiltered = signal(false);
	readonly hubFilterMessage = signal('');
	/** Drill-down del heatmap (brief 432, P68 F8.2) / cross-filter del Pareto (brief 471, P68 F9). */
	readonly drillFiltered = signal(false);
	readonly drillFilterMessage = signal('');

	readonly eventItems = this.store.eventItems;
	readonly eventLoading = this.store.eventLoading;
	readonly eventTotalCount = this.store.eventTotalCount;
	readonly eventPage = this.store.eventPage;
	readonly eventPageSize = this.store.eventPageSize;
	readonly eventPaginatorFirst = computed(() => (this.eventPage() - 1) * this.eventPageSize());
	readonly eventTotalEstimate = computed(() => {
		const total = this.eventTotalCount();
		if (total !== null) return total;
		const items = this.eventItems();
		const p = this.eventPage();
		const ps = this.eventPageSize();
		const offset = (p - 1) * ps;
		return items.length < ps ? offset + items.length : offset + ps + 1;
	});

	private readonly _trendDispatcher = effect(() => {
		const items = this.store.items();
		for (const item of items) {
			this.dataFacade.requestTrend(item.id);
		}
	});

	// #region Lista + detalle
	private readonly narrow = window.matchMedia?.('(max-width: 900px)').matches ?? false;
	readonly selectedRowId = signal<number | null>(null);
	/** En escritorio siempre hay una fila a la vista; en angosto el detalle se abre al tocarla. */
	readonly selectedRow = computed(() => {
		const items = this.items();
		return items.find((g) => g.id === this.selectedRowId()) ?? (this.narrow ? null : (items[0] ?? null));
	});
	readonly bars = computed(() => buildGroupBars(this.items()));
	readonly nothingToList = computed(
		() => !this.listFailed() && !this.hasFilters() && this.totalCount() === 0 && this.store.items().length === 0,
	);
	readonly moreFiltersOpen = signal(false);
	readonly moreFiltersCount = computed(
		() =>
			[
				this.filterSeveridad(),
				this.filterOrigen(),
				this.filterOcurrenciasMin() !== null,
				this.hideResolvedIgnored(),
				this.excluirRuido(),
				this.excluirNegocio(),
			].filter(Boolean).length,
	);
	readonly selecting = signal(false);
	readonly sortOptions: { label: string; value: ErrorGroupSortField }[] = [
		{ label: 'Ordenar por última fecha', value: 'ultimaFecha' },
		{ label: 'Ordenar por severidad', value: 'severidad' },
		{ label: 'Ordenar por ocurrencias', value: 'contadorTotal' },
	];
	readonly groupChip = groupChip;
	readonly groupTitle = groupTitle;
	readonly groupMeta = groupMeta;
	readonly groupDetailRows = groupDetailRows;
	// #endregion

	readonly estadoOptions = ESTADO_OPTIONS;
	readonly severidadOptions = SEVERIDAD_OPTIONS;
	readonly origenOptions = ORIGEN_OPTIONS;
	readonly tableSkeletonColumns = TABLE_SKELETON_COLUMNS;
	readonly searchMax = SEARCH_MAX;
	readonly getSeveridadSeverity = getSeveridadSeverity;
	readonly getOrigenIcon = getOrigenIcon;

	ngOnInit(): void {
		const hubCtx = readHubContext(this.route);
		if (hubCtx.fromHub && hubCtx.level) {
			const severidad: ErrorSeveridad = hubCtx.level === 'critical' ? 'CRITICAL' : 'WARNING';
			this.store.setFilterSeveridad(severidad);
			this.hubFiltered.set(true);
			this.hubFilterMessage.set(`Filtrado desde el hub — mostrando errores ${severidad}`);
		}

		this.route.queryParamMap
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe((params) => {
				if (!this.hubFiltered()) {
					this.hydrateFromUrl(params);
				}
				if (!this.tableReady()) {
					this.dataFacade.loadData();
				}
			});
		this.dataFacade.loadHeatmap();
		// Eventos y Priorización piden sus datos al entrar: también si la página abre en ellas.
		this.onViewModeChange(this.viewMode());
	}

	private hydrateFromUrl(params: { get(name: string): string | null }): void {
		const estado = params.get('estado') as ErrorGroupEstado | null;
		const severidad = params.get('severidad') as ErrorSeveridad | null;
		const origen = params.get('origen') as ErrorOrigen | null;
		this.store.setFilterEstado(this.estadoOptions.find((o) => o.value === estado)?.value ?? null);
		this.store.setFilterSeveridad(this.severidadOptions.find((o) => o.value === severidad)?.value ?? null);
		this.store.setFilterOrigen(this.origenOptions.find((o) => o.value === origen)?.value ?? null);
		this.store.setSearchTerm(params.get('q') ?? '');
		const paginaRaw = params.get('pagina');
		const pagina = paginaRaw ? parseInt(paginaRaw, 10) : 1;
		if (!Number.isNaN(pagina) && pagina > 0) {
			this.store.setPage(pagina);
		}
	}

	private syncUrl(): void {
		this.router.navigate([], {
			relativeTo: this.route,
			queryParams: {
				estado: this.filterEstado(),
				severidad: this.filterSeveridad(),
				origen: this.filterOrigen(),
				q: this.searchTerm() || null,
				pagina: this.page() > 1 ? String(this.page()) : null,
			},
			queryParamsHandling: 'merge',
			replaceUrl: true,
		});
	}

	onRefresh(): void {
		this.dataFacade.refresh();
		if (this.viewMode() === 'pareto') {
			this.dataFacade.loadPareto();
		}
	}
	/** Plan 41 F5 (brief 720) — entrada al hub de búsqueda de correlation ids. */
	onGoToCorrelationSearch(): void {
		void this.router.navigate(['/intranet/admin/correlation/buscar']);
	}
	onReviewMostUrgent(): void {
		const urgent = this.conclusion().urgent;
		if (!urgent) return;
		this.selectedRowId.set(urgent.id);
		this.onRowClick(urgent);
	}
	onExportGrupos(): void {
		this.dataFacade.exportarGrupos();
	}
	onExportOcurrencias(grupoId: number): void {
		this.dataFacade.exportarOcurrencias(grupoId);
	}
	onSearchChange(term: string): void {
		const truncated = term.length > SEARCH_MAX ? term.slice(0, SEARCH_MAX) : term;
		this.dataFacade.onSearchChange(truncated);
		this.syncUrl();
	}
	onFilterEstadoChange(estado: ErrorGroupEstado | null): void {
		this.store.setFilterEstado(estado);
		this.store.setPage(1);
		this.dataFacade.loadData();
		this.syncUrl();
	}
	onFilterSeveridadChange(severidad: ErrorSeveridad | null): void {
		this.store.setFilterSeveridad(severidad);
		this.store.setPage(1);
		this.dataFacade.loadData();
		if (this.viewMode() === 'events') {
			this.store.setEventPage(1);
			this.dataFacade.loadEventData();
		}
		this.syncUrl();
	}
	onFilterOrigenChange(origen: ErrorOrigen | null): void {
		this.store.setFilterOrigen(origen);
		this.store.setPage(1);
		this.dataFacade.loadData();
		if (this.viewMode() === 'events') {
			this.store.setEventPage(1);
			this.dataFacade.loadEventData();
		}
		this.syncUrl();
	}

	onHideResolvedIgnoredChange(hide: boolean): void {
		this.store.setHideResolvedIgnored(hide);
	}

	onFilterOcurrenciasMinChange(min: number | null): void {
		this.store.setFilterOcurrenciasMin(min);
		this.store.setPage(1);
		this.dataFacade.loadData();
	}

	/** A diferencia de hideResolvedIgnored, excluirRuido SÍ dispara refetch (brief 429). */
	onExcluirRuidoChange(excluir: boolean): void {
		this.store.setExcluirRuido(excluir);
		this.store.setPage(1);
		this.dataFacade.loadData();
		if (this.viewMode() === 'pareto') {
			this.dataFacade.loadPareto();
		}
	}

	/** Igual que excluirRuido, excluirNegocio SÍ dispara refetch (brief 472/471, P68 F9). */
	onExcluirNegocioChange(excluir: boolean): void {
		this.store.setExcluirNegocio(excluir);
		this.store.setPage(1);
		this.dataFacade.loadData();
		if (this.viewMode() === 'pareto') {
			this.dataFacade.loadPareto();
		}
	}

	onSortChange(field: ErrorGroupSortField): void {
		this.store.setSort(field);
		this.store.setPage(1);
		this.dataFacade.loadData();
	}

	onClearFilters(): void {
		this.store.clearFilters();
		this.store.setPage(1);
		this.hubFiltered.set(false);
		this.drillFiltered.set(false);
		this.dataFacade.loadData();
		this.syncUrl();
	}

	clearHubFilter(): void {
		this.onClearFilters();
	}

	/** Drill-down del heatmap (brief 432, P68 F8.2) — reusa la vista tabla existente. */
	onHeatmapCellClick(dateIso: string): void {
		this.store.setFilterOcurrenciaFecha(dateIso);
		this.store.setPage(1);
		this.viewMode.set('table');
		this.drillFiltered.set(true);
		const fechaLabel = new Date(`${dateIso}T00:00:00`).toLocaleDateString('es-PE', {
			day: '2-digit', month: '2-digit', year: 'numeric',
		});
		this.drillFilterMessage.set(`Filtrado desde el heatmap — mostrando errores del ${fechaLabel}`);
		this.dataFacade.loadData();
	}

	/**
	 * Cross-filter Heatmap↔Pareto (brief 471, P68 F9) — mismo patrón que
	 * `onHeatmapCellClick()`: reusa `searchTerm` (el BE ya lo aplica como
	 * `LIKE %q%` sobre `mensajeRepresentativo`) para acotar la tabla al grupo
	 * clickeado sin necesitar un filtro nuevo por id/fingerprint en el store
	 * ni en el BE. Cambia a vista Tabla porque Kanban no tiene un layout que
	 * resalte "1 solo grupo".
	 */
	onParetoBarClick(group: ErrorGroupPareto): void {
		this.store.setSearchTerm(group.mensajeRepresentativo);
		this.store.setPage(1);
		this.viewMode.set('table');
		this.drillFiltered.set(true);
		this.drillFilterMessage.set(
			`Filtrado desde el Pareto — mostrando grupo "${group.mensajeRepresentativo}"`,
		);
		this.dataFacade.loadData();
		this.syncUrl();
	}

	onPageChange(event: EduPaginatorPageEvent): void {
		const currentPageSize = this.pageSize();
		const newPageSize = event.rows ?? currentPageSize;
		const newPage = (event.page ?? 0) + 1;

		if (newPageSize !== currentPageSize) {
			this.store.setPageSize(newPageSize);
			this.store.setPage(1);
			this.dataFacade.loadData();
			this.syncUrl();
			return;
		}
		if (newPage !== this.page()) {
			this.dataFacade.loadPage(newPage);
			this.syncUrl();
		}
	}

	onRowClick(group: ErrorGroupLista): void {
		this.uiFacade.openDrawer(group);
	}

	onDrawerVisibleChange(visible: boolean): void {
		if (!visible) this.uiFacade.closeDrawer();
	}

	onOccurrenceSelected(item: OcurrenciaLista): void {
		this.uiFacade.openOccurrenceDrawer(item.id);
	}

	onOccurrenceDrawerVisibleChange(visible: boolean): void {
		if (!visible) this.uiFacade.closeOccurrenceDrawer();
	}

	onOccurrenceStaleData(_id: number): void {
		const grp = this.selectedGroup();
		if (grp) this.dataFacade.loadOcurrencias(grp.id);
	}

	onOcurrenciasPageChange(event: { page: number; pageSize: number }): void {
		const grp = this.selectedGroup();
		if (!grp) return;
		if (event.pageSize !== this.ocurrenciasPageSize()) {
			this.dataFacade.setOcurrenciasPageSize(grp.id, event.pageSize);
		} else {
			this.dataFacade.loadOcurrenciasPage(grp.id, event.page);
		}
	}

	onStatusChangeRequested(group: ErrorGroupLista): void {
		this.uiFacade.openDialog(group);
	}
	onDialogVisibleChange(visible: boolean): void {
		if (!visible) this.uiFacade.closeDialog();
	}
	onDialogConfirm(payload: { group: ErrorGroupLista; dto: CambiarEstadoErrorGroup }): void {
		this.crudFacade.cambiarEstado(payload.group.id, payload.dto, payload.group);
	}
	onDialogCancel(): void {
		this.uiFacade.closeDialog();
	}
	onViewModeChange(mode: ErrorGroupsViewMode): void {
		this.viewMode.set(mode);
		if (mode === 'events' && this.eventItems().length === 0) {
			this.dataFacade.loadEventData();
		}
		if (mode === 'pareto' && this.store.paretoItems().length === 0) {
			this.dataFacade.loadPareto();
		}
	}
	onKanbanCardDropped(payload: {
		group: ErrorGroupLista;
		fromEstado: ErrorGroupEstado;
		toEstado: ErrorGroupEstado;
	}): void {
		this.crudFacade.moveCardOptimistic(payload.group, payload.toEstado);
	}
	onHeatmapPeriodChange(days: 7 | 30): void {
		this.dataFacade.setHeatmapPeriod(days);
	}

	onHeatmapEndDateChange(date: Date | null): void {
		this.dataFacade.setHeatmapEndDate(date);
	}

	onSparklineClick(group: ErrorGroupLista): void {
		this.uiFacade.openTrendDialog(group);
		this.dataFacade.requestDeployMarkers();
	}
	onTrendDialogVisibleChange(visible: boolean): void {
		if (!visible) this.uiFacade.closeTrendDialog();
	}

	onEventRowClick(event: ErrorLogCompleto): void {
		this.uiFacade.openOccurrenceDrawer(event.id);
	}

	canMove(group: ErrorGroupLista, estado: ErrorGroupEstado): boolean {
		return ESTADO_TRANSITIONS_MAP[group.estado].includes(estado);
	}

	onQuickStatus(group: ErrorGroupLista, estado: ErrorGroupEstado): void {
		this.crudFacade.moveCardOptimistic(group, estado);
	}

	onSortFieldChange(field: ErrorGroupSortField): void {
		if (field !== this.sortField()) this.onSortChange(field);
	}

	// #region Selección múltiple + borrado (Plan 81 F4)
	onToggleSelecting(): void {
		this.selecting.update((v) => !v);
		if (!this.selecting()) this.store.clearSelection();
	}

	toggleSelectAll(): void {
		if (this.allSelected()) {
			this.store.clearSelection();
		} else {
			this.store.setSelectedIds(new Set(this.items().map((g) => g.id)));
		}
	}

	onDeleteRequested(group: ErrorGroupLista): void {
		this.confirmationService.confirm({
			message: `¿Eliminar el grupo "${group.mensajeRepresentativo}"? Esta acción no se puede deshacer.`,
			header: 'Eliminar grupo de errores',
			icon: 'pi pi-exclamation-triangle',
			acceptLabel: 'Sí, eliminar',
			rejectLabel: 'Cancelar',
			acceptButtonStyleClass: 'p-button-danger',
			accept: () => this.crudFacade.eliminar(group.id),
		});
	}

	onDeleteSelectedRequested(): void {
		const ids = [...this.selectedIds()];
		if (ids.length === 0) return;

		this.confirmationService.confirm({
			message: `¿Eliminar ${ids.length} grupo(s) de errores seleccionado(s)? Esta acción no se puede deshacer.`,
			header: 'Eliminar grupos en lote',
			icon: 'pi pi-exclamation-triangle',
			acceptLabel: 'Sí, eliminar',
			rejectLabel: 'Cancelar',
			acceptButtonStyleClass: 'p-button-danger',
			accept: () => this.crudFacade.eliminarMasivo(ids),
		});
	}
	// #endregion

	onEventPageChange(event: EduPaginatorPageEvent): void {
		const currentPageSize = this.eventPageSize();
		const newPageSize = event.rows ?? currentPageSize;
		const newPage = (event.page ?? 0) + 1;

		if (newPageSize !== currentPageSize) {
			this.store.setEventPageSize(newPageSize);
			this.store.setEventPage(1);
			this.dataFacade.loadEventData();
			return;
		}
		if (newPage !== this.eventPage()) {
			this.dataFacade.loadEventPage(newPage);
		}
	}
}
