import { DestroyRef, Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { environment } from '@config/environment';
import { createLoader, facadeErrorHandler, logger } from '@core/helpers';
import type { Loader } from '@core/helpers';
import { StorageService } from '@core/services';
import { ErrorHandlerService } from '@core/services/error';
import { WalFacadeHelper } from '@core/services/wal';

import {
	HistoryTimeRange,
	ThresholdConfig,
	resolveResolution,
	resolveTimeRange,
} from '../models/runtime-health.models';

import { RuntimeHealthService } from './runtime-health.service';
import { RuntimeHealthStore } from './runtime-health.store';

const POLL_INTERVAL_MS = 60_000;

@Injectable({ providedIn: 'root' })
export class RuntimeHealthFacade {
	// #region Dependencias
	private readonly api = inject(RuntimeHealthService);
	private readonly store = inject(RuntimeHealthStore);
	private readonly storage = inject(StorageService);
	private readonly destroyRef = inject(DestroyRef);
	private readonly errorHandler = inject(ErrorHandlerService);
	private readonly walHelper = inject(WalFacadeHelper);
	private readonly errHandler = facadeErrorHandler({ tag: 'RuntimeHealthFacade', errorHandler: this.errorHandler });
	private readonly snapshotLoader = this.loaderFor((loading) => this.store.setLoading(loading));
	private readonly historyLoader = this.loaderFor((loading) => this.store.setHistoryLoading(loading));
	private readonly alertsLoader = this.loaderFor((loading) => this.store.setAlertsLoading(loading));
	private readonly thresholdsLoader = this.loaderFor((loading) => this.store.setThresholdsLoading(loading));
	private readonly slowRequestsLoader = this.loaderFor((loading) => this.store.setSlowRequestsLoading(loading));

	private readonly alertsEndpoint = `${environment.apiUrl}/api/sistema/runtime-health/alerts`;

	private pollHandle: ReturnType<typeof setInterval> | null = null;
	// #endregion

	// #region Estado expuesto
	readonly vm = this.store.vm;
	readonly historyVm = this.store.historyVm;
	readonly alertsVm = this.store.alertsVm;
	readonly thresholdsVm = this.store.thresholdsVm;
	readonly diagnosticsVm = this.store.diagnosticsVm;
	readonly thresholds = this.store.thresholds;
	// #endregion

	constructor() {
		this.destroyRef.onDestroy(() => this.stopPolling());
	}

	// #region Comandos públicos — live snapshot
	init(): void {
		const autoRefresh = this.storage.getRuntimeHealthWidgetAutoRefresh();
		const collapsed = this.storage.getRuntimeHealthWidgetCollapsed();
		this.store.setAutoRefresh(autoRefresh);
		this.store.setCollapsed(collapsed);

		this.load();
		if (autoRefresh) this.startPolling();
	}

	load(): void {
		this.snapshotLoader.run(this.api.getSnapshot(), {
			action: 'cargar el estado del runtime',
			onData: (snapshot) => this.store.setSnapshot(snapshot),
			onError: () => this.store.setError('No se pudo cargar el estado del runtime'),
			notify: false,
		});
	}

	setAutoRefresh(enabled: boolean): void {
		this.store.setAutoRefresh(enabled);
		this.storage.setRuntimeHealthWidgetAutoRefresh(enabled);
		if (enabled) this.startPolling();
		else this.stopPolling();
	}

	setCollapsed(collapsed: boolean): void {
		this.store.setCollapsed(collapsed);
		this.storage.setRuntimeHealthWidgetCollapsed(collapsed);
	}
	// #endregion

	// #region Comandos públicos — history
	loadHistory(): void {
		const range = this.store.timeRange();
		const { from, to } = resolveTimeRange(range);
		const resolution = resolveResolution(range);

		this.historyLoader.run(this.api.getHistory(from, to, resolution), {
			action: 'cargar el historial',
			onData: (response) => this.store.setHistoryData(response.data),
			onError: () => this.store.setHistoryError('No se pudo cargar el historial'),
			notify: false,
		});
	}

	setTimeRange(range: HistoryTimeRange): void {
		this.store.setTimeRange(range);
		this.loadHistory();
	}
	// #endregion

	// #region Comandos públicos — alerts & thresholds (F3)
	loadAlerts(): void {
		this.alertsLoader.run(this.api.getAlerts(), {
			action: 'cargar alertas',
			onData: (alerts) => this.store.setAlerts(alerts),
			notify: false,
		});
	}

	loadThresholds(): void {
		this.thresholdsLoader.run(this.api.getThresholds(), {
			action: 'cargar umbrales',
			onData: (thresholds) => this.store.setThresholds(Array.isArray(thresholds) ? thresholds : []),
			notify: false,
		});
	}

	saveThresholds(thresholds: ThresholdConfig[]): void {
		this.store.setThresholdsSaving(true);
		// eslint-disable-next-line wal/no-direct-mutation-subscribe -- admin config, not domain data
		this.api
			.updateThresholds(thresholds)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (saved) => {
					this.store.setThresholds(Array.isArray(saved) ? saved : thresholds);
					this.store.setThresholdsSaving(false);
				},
				error: (err) => {
					logger.tagged('RuntimeHealthFacade', 'error', 'thresholds save failed', err);
					this.store.setThresholdsSaving(false);
				},
			});
	}

	/**
	 * Borra un conjunto de filas de RuntimeHealthSnapshot (Plan 81 F3). Una fila
	 * colapsada del timeline puede representar N snapshots consecutivos — se
	 * borran todos los rhsCodId que agrupa, no solo el más reciente.
	 */
	deleteAlerts(ids: number[]): void {
		if (ids.length === 0) return;
		this.walHelper.execute({
			operation: 'DELETE',
			resourceType: 'runtime-health-alerts',
			resourceId: ids.join(','),
			endpoint: this.alertsEndpoint,
			method: 'DELETE',
			payload: ids,
			http$: () => this.api.deleteAlerts(ids),
			consistencyLevel: 'server-confirmed',
			optimistic: { apply: () => {}, rollback: () => {} },
			onCommit: (deleted) => {
				this.errorHandler.showSuccess('Alertas eliminadas', `Se eliminaron ${deleted} alerta(s)`);
				this.loadAlerts();
			},
			onError: (err) => {
				logger.tagged('RuntimeHealthFacade', 'error', 'delete alerts failed', err);
				this.errorHandler.showError('Error al eliminar', 'Intenta de nuevo en unos segundos.');
			},
		});
	}
	// #endregion

	// #region Comandos públicos — diagnostics (F4)
	forceGc(): void {
		this.store.setForceGcLoading(true);
		this.store.setForceGcResult(null);
		this.api
			.forceGc()
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (result) => {
					this.store.setForceGcResult(result);
					this.store.setForceGcLoading(false);
				},
				error: (err) => {
					logger.tagged('RuntimeHealthFacade', 'error', 'force-gc failed', err);
					this.store.setForceGcLoading(false);
				},
			});
	}

	loadSlowRequests(top = 10): void {
		this.slowRequestsLoader.run(this.api.getSlowRequests(top), {
			action: 'cargar requests lentos',
			onData: (entries) => this.store.setSlowRequests(entries),
			notify: false,
		});
	}
	// #endregion

	// #region Polling
	private startPolling(): void {
		if (this.pollHandle) return;
		this.pollHandle = setInterval(() => this.load(), POLL_INTERVAL_MS);
	}

	private stopPolling(): void {
		if (this.pollHandle) {
			clearInterval(this.pollHandle);
			this.pollHandle = null;
		}
	}
	// #endregion

	// #region Helpers privados
	private loaderFor(setLoading: (loading: boolean) => void): Loader {
		return createLoader({ tag: 'RuntimeHealthFacade', destroyRef: this.destroyRef, errHandler: this.errHandler, setLoading });
	}
	// #endregion
}
