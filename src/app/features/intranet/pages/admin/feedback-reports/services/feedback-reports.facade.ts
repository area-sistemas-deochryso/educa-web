// #region Imports
import { DestroyRef, Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';

import { environment } from '@config/environment';
import { createLoader, downloadBlob, facadeErrorHandler, logger, resolveErrorMessage, toLocalIso } from '@core/helpers';
import { ErrorHandlerService } from '@core/services/error';
import {
	ActualizarEstadoReporteRequest,
	FeedbackReportService,
	ReporteEstado,
	ReporteUsuarioListaDto,
} from '@core/services/feedback';
import { WalFacadeHelper, WalCrossTabRefetchService } from '@core/services/wal';

import { FeedbackReportsStore } from './feedback-reports.store';

// #endregion
// #region Implementation
/**
 * Facade de la página admin de reportes.
 * - Carga estadísticas + listado en paralelo.
 * - Gestiona drawer de detalle.
 * - Aplica cambio de estado con mutación quirúrgica (no refetch completo).
 */
@Injectable({ providedIn: 'root' })
export class FeedbackReportsFacade {
	private readonly service = inject(FeedbackReportService);
	private readonly store = inject(FeedbackReportsStore);
	private readonly wal = inject(WalFacadeHelper);
	private readonly errorHandler = inject(ErrorHandlerService);
	private readonly crossTabRefetch = inject(WalCrossTabRefetchService);
	private readonly destroyRef = inject(DestroyRef);
	private readonly apiUrl = `${environment.apiUrl}/api/sistema/reportes-usuario`;
	private readonly errHandler = facadeErrorHandler({ tag: 'FeedbackReportsFacade', errorHandler: this.errorHandler });
	private readonly itemsLoader = createLoader({
		tag: 'FeedbackReportsFacade',
		destroyRef: this.destroyRef,
		errHandler: this.errHandler,
		setLoading: (loading) => this.store.setLoading(loading),
	});
	private readonly detalleLoader = createLoader({
		tag: 'FeedbackReportsFacade',
		destroyRef: this.destroyRef,
		errHandler: this.errHandler,
		setLoading: (loading) => this.store.setDetalleLoading(loading),
	});

	readonly vm = this.store.vm;

	// #region Search debounce trigger
	private readonly searchTrigger$ = new Subject<string>();
	// #endregion

	constructor() {
		this.searchTrigger$
			.pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
			.subscribe((term) => {
				this.store.setSearchQuery(term);
				this.store.setPage(1);
				this.loadItems();
			});

		this.crossTabRefetch.subscribe({
			resourceType: 'reporte-usuario',
			refetchItems: () => this.loadItems(),
			refetchStats: () => this.loadEstadisticas(),
			destroyRef: this.destroyRef,
		});
	}

	// #region Carga inicial
	loadAll(): void {
		this.loadEstadisticas();
		this.loadItems();
	}

	loadEstadisticas(): void {
		this.service
			.obtenerEstadisticas()
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (stats) => {
					this.store.setEstadisticas(stats);
					this.store.setStatsFailed(false);
					this.store.setStatsReady(true);
				},
				error: (err) => {
					logger.error('[FeedbackReportsFacade] Error cargando estadísticas', err);
					this.store.setStatsFailed(true);
					this.store.setStatsReady(true);
				},
			});
	}

	loadItems(): void {
		if (this.store.loading()) return;
		const s = this.store;
		s.setError(null);
		this.itemsLoader.run(
			this.service.listar({
				tipo: s.filterTipo(),
				estado: s.filterEstado(),
				desde: this.toIso(s.filterDesde()),
				hasta: this.toIso(s.filterHasta()),
				q: s.searchQuery() || null,
				correlationId: s.filterCorrelationId(),
				page: s.page(),
				pageSize: s.pageSize(),
			}),
			{
				action: 'cargar listado',
				onData: (result) => {
					this.store.setItems(result.data);
					this.store.setPaginationData(result.page, result.pageSize, result.total);
					this.store.setTableReady(true);
				},
				onError: () => {
					this.store.setError('No se pudieron cargar los reportes');
					this.store.setTableReady(true);
				},
				notify: false,
			},
		);
	}

	/** Handler del `p-table` lazy — convierte `first`/`rows` de PrimeNG a `page`/`pageSize`. */
	loadPage(page: number, pageSize: number): void {
		this.store.setPageSize(pageSize);
		this.store.setPage(page);
		this.loadItems();
	}

	/** Búsqueda libre — debounced vía `searchTrigger$` (ver constructor). */
	onSearchChange(term: string): void {
		this.searchTrigger$.next(term);
	}
	// #endregion

	// #region Filtros
	setFilterTipo(tipo: string | null): void {
		this.store.setFilterTipo(tipo);
		this.store.setPage(1);
		this.loadItems();
	}

	setFilterEstado(estado: string | null): void {
		this.store.setFilterEstado(estado);
		this.store.setPage(1);
		this.loadItems();
	}

	setFilterDesde(desde: Date | null): void {
		this.store.setFilterDesde(desde);
		this.store.setPage(1);
		this.loadItems();
	}

	setFilterHasta(hasta: Date | null): void {
		this.store.setFilterHasta(hasta);
		this.store.setPage(1);
		this.loadItems();
	}

	clearFilters(): void {
		this.store.clearFilters();
		this.loadItems();
	}

	/**
	 * El hub linkea acá con `?correlationId=<id>`. El page setea el filtro y
	 * dispara load; el facade pasa `correlationId` como filtro real de la
	 * query al BE (`GET /api/sistema/reportes-usuario?correlationId=...`),
	 * que hace match exacto server-side. Ya no es deuda técnica: el DTO de
	 * lista expone `correlationId` y el filtro filtra de verdad.
	 */
	setFilterCorrelationId(correlationId: string | null): void {
		this.store.setFilterCorrelationId(correlationId);
		this.store.setPage(1);
		this.loadItems();
	}
	// #endregion

	// #region Exportar CSV
	exportarCsv(): void {
		const s = this.store;
		this.service
			.exportarCsv({
				tipo: s.filterTipo(),
				estado: s.filterEstado(),
				desde: this.toIso(s.filterDesde()),
				hasta: this.toIso(s.filterHasta()),
				q: s.searchQuery() || null,
				correlationId: s.filterCorrelationId(),
			})
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (blob) => {
					const fecha = new Date().toISOString().split('T')[0];
					downloadBlob(blob, `reportes-usuario-${fecha}.csv`);
				},
				error: (err) => {
					logger.error('[FeedbackReportsFacade] Error exportando CSV', err);
					this.errorHandler.showError(
						'No se pudo exportar',
						resolveErrorMessage(err, 'Ocurrió un error al generar el archivo CSV.'),
					);
				},
			});
	}
	// #endregion

	// #region Drawer
	openDetalle(item: ReporteUsuarioListaDto): void {
		this.store.openDrawer(item);
		this.detalleLoader.run(this.service.obtenerDetalle(item.id), {
			action: 'cargar detalle',
			onData: (detalle) => this.store.setDetalle(detalle),
			notify: false,
		});
	}

	closeDetalle(): void {
		this.store.closeDrawer();
	}
	// #endregion

	// #region Cambio de estado
	cambiarEstado(estado: ReporteEstado, observacion: string | null): void {
		const detalle = this.store.detalle();
		if (!detalle) return;
		if (this.store.estadoUpdating()) return;

		const reporteId = detalle.id;
		const estadoPrevio = detalle.estado;
		const snapshot = detalle;

		const payload: ActualizarEstadoReporteRequest = {
			estado,
			observacion,
			rowVersion: detalle.rowVersion,
		};

		this.wal.execute({
			operation: 'UPDATE',
			resourceType: 'reporte-usuario',
			resourceId: reporteId,
			endpoint: `${this.apiUrl}/${reporteId}/estado`,
			method: 'PATCH',
			payload,
			http$: () => this.service.actualizarEstado(reporteId, payload),
			optimistic: {
				apply: () => {
					this.store.setEstadoUpdating(true);
					this.store.updateItemEstado(reporteId, estado);
					this.store.setDetalle({ ...snapshot, estado });
				},
				rollback: () => {
					this.store.updateItemEstado(reporteId, estadoPrevio);
					this.store.setDetalle(snapshot);
					this.store.setEstadoUpdating(false);
				},
			},
			onCommit: () => {
				// Recargamos detalle para refrescar rowVersion y auditoría (campos
				// derivados del server que no podemos conocer sin consultar).
				this.service
					.obtenerDetalle(reporteId)
					.pipe(takeUntilDestroyed(this.destroyRef))
					.subscribe({
						next: (d) => this.store.setDetalle(d),
						error: () => { /* ignoramos: el listado ya está actualizado */ },
					});
				this.store.setEstadoUpdating(false);
				this.loadEstadisticas();
			},
			onError: (err) => {
				logger.error('[FeedbackReportsFacade] Error cambiando estado', err);
			},
		});
	}
	// #endregion

	// #region Mutaciones — Eliminar
	/**
	 * Elimina un reporte manualmente. Útil para limpiar reportes huérfanos
	 * (ej: correlation ID apunta a un error ya purgado). Aplica optimistic:
	 * cierra drawer, remueve del listado, refresca stats. En error: restaura.
	 */
	deleteReporte(id: number): void {
		// Snapshot para rollback
		const snapshot = this.store.items();

		// Optimistic: cerrar drawer + remover del listado
		this.store.closeDrawer();
		this.store.removeItem(id);

		// eslint-disable-next-line wal/no-direct-mutation-subscribe -- Razón: reportes-usuario admin-only, acción destructiva que NO debe encolarse offline. Si falla, el admin debe ver el error y reintentar manualmente.
		this.service
			.eliminar(id)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: () => {
					this.errorHandler.showSuccess(
						'Reporte eliminado',
						'El reporte se eliminó correctamente',
					);
					this.loadEstadisticas();
				},
				error: (err) => {
					logger.error('[FeedbackReportsFacade] Error al eliminar reporte', err);
					// Rollback: restaurar snapshot
					this.store.setItems(snapshot);
					this.errorHandler.showError(
						'No se pudo eliminar',
						resolveErrorMessage(err, 'Ocurrió un error al eliminar el reporte. Se restauró la lista.'),
					);
				},
			});
	}
	// #endregion

	// #region Helpers
	private toIso(date: Date | null): string | null {
		if (!date) return null;
		return toLocalIso(date);
	}
	// #endregion
}
// #endregion
