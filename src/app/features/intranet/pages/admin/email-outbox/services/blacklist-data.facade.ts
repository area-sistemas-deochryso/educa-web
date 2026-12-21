import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';

import { createLoader, facadeErrorHandler } from '@core/helpers';
import { WalCrossTabRefetchService } from '@core/services';
import { ErrorHandlerService } from '@core/services/error';
import {
	BlacklistFiltros,
	EmailBlacklistFiltroEstado,
	EmailBlacklistMotivo,
} from '@data/models';

import { BlacklistService } from './blacklist.service';
import { BlacklistStore } from './blacklist.store';

@Injectable({ providedIn: 'root' })
export class BlacklistDataFacade {
	// #region Dependencias
	private readonly api = inject(BlacklistService);
	private readonly store = inject(BlacklistStore);
	private readonly crossTabRefetch = inject(WalCrossTabRefetchService);
	private readonly destroyRef = inject(DestroyRef);
	private readonly errHandler = facadeErrorHandler({ tag: 'BlacklistDataFacade', errorHandler: inject(ErrorHandlerService) });
	private readonly listLoader = createLoader({
		tag: 'BlacklistDataFacade',
		destroyRef: this.destroyRef,
		errHandler: this.errHandler,
		setLoading: (loading) => this.store.setLoading(loading),
	});
	private readonly trendLoader = createLoader({
		tag: 'BlacklistDataFacade',
		destroyRef: this.destroyRef,
		errHandler: this.errHandler,
		setLoading: (loading) => this.store.setTrendLoading(loading),
	});
	// #endregion

	// #region ViewModel
	readonly vm = computed(() => ({
		items: this.store.items(),
		loading: this.store.loading(),
		tableReady: this.store.tableReady(),
		loadFailed: this.store.error() !== null,
		page: this.store.page(),
		pageSize: this.store.pageSize(),
		totalRecords: this.store.totalRecords(),
		searchTerm: this.store.searchTerm(),
		filterMotivo: this.store.filterMotivo(),
		filterEstado: this.store.filterEstadoBlacklist(),
		hasActiveFilters: this.store.hasActiveFilters(),
		estadisticas: this.store.estadisticas(),
		dialogVisible: this.store.dialogVisible(),
		drawerVisible: this.store.drawerVisible(),
		drawerItem: this.store.drawerItem(),
		formData: this.store.formData(),
		trend: this.store.trend(),
		trendLoading: this.store.trendLoading(),
	}));
	// #endregion

	// #region Search debounce trigger
	private readonly searchTrigger$ = new Subject<string>();

	constructor() {
		this.searchTrigger$
			.pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
			.subscribe((term) => {
				this.store.setSearchTerm(term);
				this.store.setPage(1);
				this.loadData();
			});

		this.crossTabRefetch.subscribe({
			resourceType: 'email-blacklist',
			refetchItems: () => {
				this.loadData();
				this.loadStats();
			},
			destroyRef: this.destroyRef,
		});
	}
	// #endregion

	// #region Listado paginado
	private getFiltros(): BlacklistFiltros {
		return {
			estado: this.store.filterEstadoBlacklist(),
			motivo: this.store.filterMotivo(),
			q: this.store.searchTerm() || null,
		};
	}

	loadData(): void {
		if (this.store.loading()) return;

		this.listLoader.run(this.api.getPaginado(this.getFiltros(), this.store.page(), this.store.pageSize()), {
			action: 'cargar listado',
			onData: (result) => {
				this.store.setError(null);
				this.store.setItems(result.data);
				this.store.setPaginationData(result.page, result.pageSize, result.total);
				this.store.setTableReady(true);
			},
			onError: () => {
				this.store.setError('LOAD_FAILED');
				this.store.setTableReady(true);
			},
			notify: false,
		});
	}

	loadPage(page: number, pageSize: number): void {
		this.store.setPageSize(pageSize);
		this.store.setPage(page);
		this.loadData();
	}

	refresh(): void {
		this.store.setPage(1);
		this.loadData();
		this.loadStats();
	}
	// #endregion

	// #region Filtros (UI handlers)
	onSearchChange(term: string): void {
		this.searchTrigger$.next(term);
	}

	onFilterMotivoChange(motivo: EmailBlacklistMotivo | null): void {
		this.store.setFilterMotivo(motivo);
		this.store.setPage(1);
		this.loadData();
	}

	onFilterEstadoChange(estado: EmailBlacklistFiltroEstado | null): void {
		this.store.setFilterEstadoBlacklist(estado);
		this.store.setPage(1);
		this.loadData();
	}

	clearFiltros(): void {
		this.store.clearFiltros();
		this.loadData();
	}
	// #endregion

	// #region Estadísticas globales
	private readonly _statsFailed = signal(false);
	readonly statsFailed = this._statsFailed.asReadonly();

	/** Una sola consulta al entrar y al refrescar; las mutaciones ajustan el store. */
	loadStats(): void {
		this.api
			.getEstadisticas()
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: ({ total, activas, despejadas }) => {
					this._statsFailed.set(false);
					this.store.setEstadisticas({ total, activas, inactivas: despejadas });
				},
				error: () => this._statsFailed.set(true),
			});
	}
	// #endregion

	// #region Trend (30d sparkline)
	loadTrend(): void {
		if (this.store.trendLoading()) return;

		this.trendLoader.run(this.api.getTrend(), {
			action: 'cargar tendencia',
			onData: (data) => this.store.setTrend(data),
			notify: false,
		});
	}
	// #endregion

	// #region Form data (dialog "Agregar")
	updateFormCorreo(value: string): void {
		this.store.updateFormField('correo', value);
	}

	updateFormMotivo(value: EmailBlacklistMotivo | null): void {
		this.store.updateFormField('motivo', value);
	}

	updateFormObservacion(value: string): void {
		this.store.updateFormField('observacion', value);
	}
	// #endregion
}
