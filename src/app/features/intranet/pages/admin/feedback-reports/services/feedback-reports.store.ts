// #region Imports
import { Injectable, computed, signal } from '@angular/core';

import type {
	ReporteUsuarioDetalleDto,
	ReporteUsuarioEstadisticasDto,
	ReporteUsuarioListaDto,
} from '@core/services/feedback';

// #endregion
// #region Implementation
/**
 * Store de la página admin de reportes de usuario.
 * Mantiene items, filtros, drawer de detalle y estadísticas.
 */
@Injectable({ providedIn: 'root' })
export class FeedbackReportsStore {
	// #region Estado privado
	private readonly _items = signal<ReporteUsuarioListaDto[]>([]);
	private readonly _estadisticas = signal<ReporteUsuarioEstadisticasDto | null>(null);
	private readonly _loading = signal(false);
	private readonly _error = signal<string | null>(null);
	private readonly _statsReady = signal(false);
	private readonly _statsFailed = signal(false);
	private readonly _tableReady = signal(false);

	// Filtros
	private readonly _filterTipo = signal<string | null>(null);
	private readonly _filterEstado = signal<string | null>(null);
	private readonly _filterDesde = signal<Date | null>(null);
	private readonly _filterHasta = signal<Date | null>(null);
	private readonly _filterCorrelationId = signal<string | null>(null);
	private readonly _searchQuery = signal<string>('');

	// Paginación server-side
	private readonly _page = signal(1);
	private readonly _pageSize = signal(20);
	private readonly _total = signal(0);

	// Drawer
	private readonly _drawerVisible = signal(false);
	private readonly _selectedItem = signal<ReporteUsuarioListaDto | null>(null);
	private readonly _detalle = signal<ReporteUsuarioDetalleDto | null>(null);
	private readonly _detalleLoading = signal(false);
	private readonly _estadoUpdating = signal(false);
	// #endregion

	// #region Lecturas públicas
	readonly items = this._items.asReadonly();
	readonly estadisticas = this._estadisticas.asReadonly();
	readonly loading = this._loading.asReadonly();
	readonly error = this._error.asReadonly();
	readonly statsReady = this._statsReady.asReadonly();
	readonly statsFailed = this._statsFailed.asReadonly();
	readonly tableReady = this._tableReady.asReadonly();
	readonly filterTipo = this._filterTipo.asReadonly();
	readonly filterEstado = this._filterEstado.asReadonly();
	readonly filterDesde = this._filterDesde.asReadonly();
	readonly filterHasta = this._filterHasta.asReadonly();
	readonly filterCorrelationId = this._filterCorrelationId.asReadonly();
	readonly searchQuery = this._searchQuery.asReadonly();
	readonly page = this._page.asReadonly();
	readonly pageSize = this._pageSize.asReadonly();
	readonly total = this._total.asReadonly();
	readonly drawerVisible = this._drawerVisible.asReadonly();
	readonly selectedItem = this._selectedItem.asReadonly();
	readonly detalle = this._detalle.asReadonly();
	readonly detalleLoading = this._detalleLoading.asReadonly();
	readonly estadoUpdating = this._estadoUpdating.asReadonly();
	// #endregion

	// #region Computed
	readonly totalItems = computed(() => this._items().length);
	// #endregion

	// #region ViewModel
	readonly vm = computed(() => ({
		items: this._items(),
		estadisticas: this._estadisticas(),
		loading: this._loading(),
		error: this._error(),
		statsReady: this._statsReady(),
		statsFailed: this._statsFailed(),
		tableReady: this._tableReady(),
		filterTipo: this._filterTipo(),
		filterEstado: this._filterEstado(),
		filterDesde: this._filterDesde(),
		filterHasta: this._filterHasta(),
		filterCorrelationId: this._filterCorrelationId(),
		searchQuery: this._searchQuery(),
		page: this._page(),
		pageSize: this._pageSize(),
		total: this._total(),
		drawerVisible: this._drawerVisible(),
		selectedItem: this._selectedItem(),
		detalle: this._detalle(),
		detalleLoading: this._detalleLoading(),
		estadoUpdating: this._estadoUpdating(),
		totalItems: this.totalItems(),
	}));
	// #endregion

	// #region Comandos — Data
	setItems(items: ReporteUsuarioListaDto[]): void {
		this._items.set(items);
	}
	setEstadisticas(stats: ReporteUsuarioEstadisticasDto): void {
		this._estadisticas.set(stats);
	}
	setLoading(v: boolean): void {
		this._loading.set(v);
	}
	setError(error: string | null): void {
		this._error.set(error);
	}
	setStatsReady(v: boolean): void {
		this._statsReady.set(v);
	}
	setStatsFailed(v: boolean): void {
		this._statsFailed.set(v);
	}
	setTableReady(v: boolean): void {
		this._tableReady.set(v);
	}
	// #endregion

	// #region Comandos — Filtros
	setFilterTipo(v: string | null): void {
		this._filterTipo.set(v);
	}
	setFilterEstado(v: string | null): void {
		this._filterEstado.set(v);
	}
	setFilterDesde(v: Date | null): void {
		this._filterDesde.set(v);
	}
	setFilterHasta(v: Date | null): void {
		this._filterHasta.set(v);
	}
	setFilterCorrelationId(v: string | null): void {
		this._filterCorrelationId.set(v);
	}
	setSearchQuery(v: string): void {
		this._searchQuery.set(v);
	}
	clearFilters(): void {
		this._filterTipo.set(null);
		this._filterEstado.set(null);
		this._filterDesde.set(null);
		this._filterHasta.set(null);
		this._filterCorrelationId.set(null);
		this._searchQuery.set('');
		this._page.set(1);
	}
	// #endregion

	// #region Comandos — Paginación
	setPage(v: number): void {
		this._page.set(v);
	}
	setPageSize(v: number): void {
		this._pageSize.set(v);
	}
	setPaginationData(page: number, pageSize: number, total: number): void {
		this._page.set(page);
		this._pageSize.set(pageSize);
		this._total.set(total);
	}
	// #endregion

	// #region Comandos — Drawer
	openDrawer(item: ReporteUsuarioListaDto): void {
		this._selectedItem.set(item);
		this._drawerVisible.set(true);
		this._detalle.set(null);
	}

	closeDrawer(): void {
		this._drawerVisible.set(false);
		this._selectedItem.set(null);
		this._detalle.set(null);
	}

	setDetalle(detalle: ReporteUsuarioDetalleDto): void {
		this._detalle.set(detalle);
	}
	setDetalleLoading(v: boolean): void {
		this._detalleLoading.set(v);
	}
	setEstadoUpdating(v: boolean): void {
		this._estadoUpdating.set(v);
	}

	/** Mutación quirúrgica: actualiza estado de un ítem sin refetch completo. */
	updateItemEstado(id: number, estado: ReporteUsuarioListaDto['estado']): void {
		this._items.update((list) =>
			list.map((i) => (i.id === id ? { ...i, estado } : i)),
		);
	}

	/** Mutación quirúrgica: elimina un ítem del listado sin refetch. */
	removeItem(id: number): void {
		this._items.update((list) => list.filter((i) => i.id !== id));
	}
	// #endregion
}
// #endregion
