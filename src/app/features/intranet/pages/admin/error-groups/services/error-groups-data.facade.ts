import { DestroyRef, Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';

import { createLoader, downloadBlob, facadeErrorHandler, logger } from '@core/helpers';
import type { Loader } from '@core/helpers';
import { ErrorHandlerService, WalCrossTabRefetchService } from '@core/services';
import { RuntimeHealthService } from '@features/intranet/pages/admin/sistema/runtime-health/services/runtime-health.service';

import { ErrorGroupsService } from './error-groups.service';
import { ErrorGroupsStore } from './error-groups.store';
import { ErrorGroupsTrendQueue } from './error-groups-trend-queue';
import { ErrorGroupsHeatmap } from './error-groups-heatmap';
import { ErrorGroupsPareto } from './error-groups-pareto';
import { ErrorGroupsDeployMarkers } from './error-groups-deploy-markers';

@Injectable({ providedIn: 'root' })
export class ErrorGroupsDataFacade {
	// #region Dependencias
	private readonly api = inject(ErrorGroupsService);
	private readonly store = inject(ErrorGroupsStore);
	private readonly crossTabRefetch = inject(WalCrossTabRefetchService);
	private readonly destroyRef = inject(DestroyRef);
	private readonly errHandler = facadeErrorHandler({ tag: 'ErrorGroupsDataFacade', errorHandler: inject(ErrorHandlerService) });
	private readonly listLoader = this.loaderFor((loading) => this.store.setLoading(loading));
	private readonly pageLoader = this.loaderFor((loading) => this.store.setLoading(loading));
	private readonly detalleLoader = this.loaderFor((loading) => this.store.setDetalleLoading(loading));
	private readonly ocurrenciasLoader = this.loaderFor((loading) => this.store.setOcurrenciasLoading(loading));
	private readonly eventListLoader = this.loaderFor((loading) => this.store.setEventLoading(loading));
	private readonly eventPageLoader = this.loaderFor((loading) => this.store.setEventLoading(loading));
	private readonly runtimeHealthApi = inject(RuntimeHealthService);
	private readonly trendQueue = new ErrorGroupsTrendQueue(this.api, this.store, (source$) =>
		source$.pipe(takeUntilDestroyed(this.destroyRef)),
	);
	private readonly heatmap = new ErrorGroupsHeatmap(this.api, this.store, (source$) =>
		source$.pipe(takeUntilDestroyed(this.destroyRef)),
	);
	private readonly pareto = new ErrorGroupsPareto(this.api, this.store, (source$) =>
		source$.pipe(takeUntilDestroyed(this.destroyRef)),
	);
	private readonly deployMarkers = new ErrorGroupsDeployMarkers(
		this.runtimeHealthApi,
		this.store,
		(source$) => source$.pipe(takeUntilDestroyed(this.destroyRef)),
	);
	// #endregion

	// #region Search debounce trigger
	private readonly searchTrigger$ = new Subject<string>();

	constructor() {
		this.searchTrigger$
			.pipe(
				debounceTime(300),
				distinctUntilChanged(),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe((term) => {
				this.store.setSearchTerm(term);
				this.store.setPage(1);
				this.loadData();
			});

		this.crossTabRefetch.subscribe({
			resourceType: 'error-groups',
			refetchItems: () => this.loadData(),
			destroyRef: this.destroyRef,
		});
	}
	// #endregion

	// #region Listado + count
	loadData(): void {
		// Audit #198: sin guard de loading() (perdía recargas legítimas); gana la última y se cancela la carga de página.
		this.pageLoader.cancel();
		this.store.setListFailed(false);

		this.listLoader.run(
			this.api.getList(
				this.store.filterEstado(),
				this.store.filterSeveridad(),
				this.store.filterOrigen(),
				this.store.searchTerm() || null,
				this.store.filterOcurrenciasMin(),
				this.store.excluirRuido(),
				this.store.sortField(),
				this.store.sortDireccion(),
				this.store.page(),
				this.store.pageSize(),
				this.store.filterOcurrenciaFecha(),
				this.store.excluirNegocio(),
			),
			{
				action: 'cargar grupos',
				onData: (items) => {
					this.store.setGroups(items);
					this.store.setTableReady(true);
				},
				onError: () => {
					this.store.setListFailed(true);
					this.store.setTableReady(true);
				},
				notify: false,
			},
		);

		this.loadCount();
	}

	private loadCount(): void {
		this.api
			.getCount(
				this.store.filterEstado(),
				this.store.filterSeveridad(),
				this.store.filterOrigen(),
				this.store.searchTerm() || null,
				this.store.filterOcurrenciasMin(),
				this.store.excluirRuido(),
				null,
				null,
				this.store.filterOcurrenciaFecha(),
				this.store.excluirNegocio(),
			)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (count) => this.store.setTotalCount(count),
				error: (err) => {
					logger.warn('[ErrorGroupsDataFacade] Error al cargar count', err);
					this.store.setTotalCount(null);
				},
			});
	}

	loadPage(page: number): void {
		this.store.setPage(page);
		// Cambio de página NO recarga el count (mismos filtros).
		this.listLoader.cancel();
		this.store.setListFailed(false);
		this.pageLoader.run(
			this.api.getList(
				this.store.filterEstado(),
				this.store.filterSeveridad(),
				this.store.filterOrigen(),
				this.store.searchTerm() || null,
				this.store.filterOcurrenciasMin(),
				this.store.excluirRuido(),
				this.store.sortField(),
				this.store.sortDireccion(),
				this.store.page(),
				this.store.pageSize(),
				this.store.filterOcurrenciaFecha(),
				this.store.excluirNegocio(),
			),
			{
				action: 'cargar página',
				onData: (items) => this.store.setGroups(items),
				onError: () => this.store.setListFailed(true),
				notify: false,
			},
		);
	}

	refresh(): void {
		this.store.setPage(1);
		this.loadData();
	}

	exportarGrupos(): void {
		this.api
			.exportarGrupos(
				this.store.filterEstado(),
				this.store.filterSeveridad(),
				this.store.filterOrigen(),
				this.store.searchTerm() || null,
				this.store.filterOcurrenciasMin(),
				this.store.excluirRuido(),
				this.store.sortField(),
				this.store.sortDireccion(),
				this.store.filterOcurrenciaFecha(),
				this.store.excluirNegocio(),
			)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (blob) => {
					const fecha = new Date().toISOString().split('T')[0];
					downloadBlob(blob, `error-groups-${fecha}.csv`);
				},
				error: (err) => {
					logger.error('[ErrorGroupsDataFacade] Error exportando grupos CSV', err);
				},
			});
	}
	// #endregion

	// #region Detalle del grupo
	loadGroupDetalle(id: number): void {
		this.store.setSelectedDetalle(null);
		this.detalleLoader.run(this.api.getDetalle(id), {
			action: 'cargar detalle',
			onData: (detalle) => this.store.setSelectedDetalle(detalle),
			notify: false,
		});
	}

	/**
	 * Refetch del grupo después de un conflicto de RowVersion. Actualiza el
	 * item del listado con el rowVersion fresco y refresca el detalle si está
	 * abierto.
	 */
	refetchGroup(id: number): void {
		this.api
			.getDetalle(id)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (detalle) => {
					this.store.setSelectedDetalle(detalle);
					// Sync del listado con el rowVersion fresco
					this.store.updateGroupEstado(id, detalle.estado, {
						rowVersion: detalle.rowVersion,
					});
				},
				error: (err) => {
					logger.error('[ErrorGroupsDataFacade] Error al refetchear grupo:', err);
				},
			});
	}
	// #endregion

	// #region Ocurrencias del grupo
	loadOcurrencias(grupoId: number): void {
		this.ocurrenciasLoader.run(
			this.api.getOcurrencias(grupoId, this.store.ocurrenciasPage(), this.store.ocurrenciasPageSize()),
			{
				action: 'cargar ocurrencias',
				onData: (items) => this.store.setOcurrencias(items),
				notify: false,
			},
		);
	}

	loadOcurrenciasPage(grupoId: number, page: number): void {
		this.store.setOcurrenciasPage(page);
		this.loadOcurrencias(grupoId);
	}

	setOcurrenciasPageSize(grupoId: number, pageSize: number): void {
		this.store.setOcurrenciasPageSize(pageSize);
		this.store.setOcurrenciasPage(1);
		this.loadOcurrencias(grupoId);
	}

	exportarOcurrencias(grupoId: number): void {
		this.api
			.exportarOcurrencias(grupoId)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (blob) => {
					const fecha = new Date().toISOString().split('T')[0];
					downloadBlob(blob, `error-group-${grupoId}-ocurrencias-${fecha}.csv`);
				},
				error: (err) => {
					logger.error('[ErrorGroupsDataFacade] Error exportando ocurrencias CSV', err);
				},
			});
	}
	// #endregion

	// #region Search trigger
	onSearchChange(term: string): void {
		this.searchTrigger$.next(term);
	}
	// #endregion

	// #region Heatmap (Plan 43 F5:5.2)
	loadHeatmap(): void {
		this.heatmap.loadHeatmap();
	}

	setHeatmapPeriod(days: 7 | 30): void {
		this.heatmap.setHeatmapPeriod(days);
	}

	setHeatmapEndDate(date: Date | null): void {
		this.heatmap.setHeatmapEndDate(date);
	}
	// #endregion

	// #region Pareto (brief 433, P68 F8.3)
	loadPareto(): void {
		this.pareto.loadPareto();
	}
	// #endregion

	// #region Event view (Plan 45 F2.2)
	loadEventData(): void {
		if (this.store.eventLoading()) return;

		this.eventListLoader.run(
			this.api.getErrorList(
				this.store.filterOrigen(),
				this.store.filterSeveridad(),
				null,
				this.store.eventPage(),
				this.store.eventPageSize(),
			),
			{
				action: 'cargar eventos',
				onData: (items) => this.store.setEventItems(items),
				notify: false,
			},
		);

		this.api
			.getErrorCount(
				this.store.filterOrigen(),
				this.store.filterSeveridad(),
				null,
			)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (count) => this.store.setEventTotalCount(count),
				error: () => this.store.setEventTotalCount(null),
			});
	}

	loadEventPage(page: number): void {
		this.store.setEventPage(page);
		if (this.store.eventLoading()) return;
		this.eventPageLoader.run(
			this.api.getErrorList(
				this.store.filterOrigen(),
				this.store.filterSeveridad(),
				null,
				this.store.eventPage(),
				this.store.eventPageSize(),
			),
			{
				action: 'cargar eventos página',
				onData: (items) => this.store.setEventItems(items),
				notify: false,
			},
		);
	}
	// #endregion

	// #region Trend 30d (Plan 43 Chat 1.2)
	requestTrend(grupoId: number): void {
		this.trendQueue.requestTrend(grupoId);
	}
	// #endregion

	// #region Marcadores de deploy (brief 473, F11)
	requestDeployMarkers(): void {
		this.deployMarkers.requestDeployMarkers();
	}
	// #endregion

	// #region Helpers privados
	private loaderFor(setLoading: (loading: boolean) => void): Loader {
		return createLoader({ tag: 'ErrorGroupsDataFacade', destroyRef: this.destroyRef, errHandler: this.errHandler, setLoading });
	}
	// #endregion
}
