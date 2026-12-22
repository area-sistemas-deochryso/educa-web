import { DestroyRef, inject, Injectable } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription, timer } from 'rxjs';

import { createLoader, logger, facadeErrorHandler, type FacadeErrorHandler, type Loader } from '@core/helpers';
import { ErrorHandlerService } from '@core/services';

import { EmailHubService, EmailOutboxApiService, SerieTemporalGranularidad } from '@features/intranet/pages/admin/email-outbox-shared';

const LOG_TAG = 'EmailMonitoreo:Facade';

import { EmailMonitoreoApiService } from './email-monitoreo.api.service';
import { EmailMonitoreoStore } from './email-monitoreo.store';

/** Polling fallback cuando SignalR no conecta — INV-MAIL04 (60s para defer-fail-status). */
const DEFER_FAIL_POLL_MS = 30_000;

@Injectable({ providedIn: 'root' })
export class EmailMonitoreoFacade {
	// #region Dependencias
	private api = inject(EmailMonitoreoApiService);
	private store = inject(EmailMonitoreoStore);
	private hub = inject(EmailHubService);
	private outboxApi = inject(EmailOutboxApiService);
	private destroyRef = inject(DestroyRef);
	private errHandler: FacadeErrorHandler = facadeErrorHandler({
		tag: 'EmailMonitoreoFacade',
		errorHandler: inject(ErrorHandlerService),
	});
	private deferFailLoader = this.loaderFor((loading) => this.store.setDeferFailLoading(loading));
	private senderLoader = this.loaderFor((loading) => this.store.setSenderLoading(loading));
	private topLoader = this.loaderFor((loading) => this.store.setTopLoading(loading));
	private serieLoader = this.loaderFor((loading) => this.store.setSerieLoading(loading));
	private dominiosLoader = this.loaderFor((loading) => this.store.setDominiosLoading(loading));
	private candidatosLoader = this.loaderFor((loading) => this.store.setCandidatosLoading(loading));
	// #endregion

	private deferFailPollSub: Subscription | null = null;
	private hubStarted = false;
	/** Suscripciones a los eventos del hub: el facade es root, así que `destroyRef` no las limpia al salir de la página. */
	private hubSubs: Subscription | null = null;

	// #region Estado expuesto
	readonly vm = this.store.vm;
	readonly hubConnected = this.hub.connected;
	// #endregion

	// #region Comandos: orquestación
	loadAll(): void {
		this.loadDeferFailStatus();
		this.loadSenderStats();
		this.loadTopDestinatarios();
		this.loadSerieTemporal();
		this.loadDominios();
		this.loadCandidatos();
	}

	refreshAll(): void {
		this.loadAll();
	}
	// #endregion

	// #region Comandos: por-tile
	loadDeferFailStatus(): void {
		this.deferFailLoader.run(this.outboxApi.deferFailStatus(), {
			action: 'cargar estado defer/fail',
			onData: (status) => this.store.setDeferFailStatus(status),
		});
	}

	loadSenderStats(): void {
		const { ventanaDias } = this.store.filters();
		this.senderLoader.run(this.api.getSenderStats(ventanaDias), {
			action: 'cargar estadísticas de remitentes',
			onData: (items) => this.store.setSenderStats(items),
		});
	}

	loadTopDestinatarios(): void {
		const { ventanaDias, topLimit } = this.store.filters();
		this.topLoader.run(this.api.getTopDestinatarios(ventanaDias, topLimit), {
			action: 'cargar top destinatarios',
			onData: (items) => this.store.setTopDestinatarios(items),
		});
	}

	loadSerieTemporal(): void {
		const { granularidad } = this.store.filters();
		this.serieLoader.run(this.api.getSerieTemporal(granularidad), {
			action: 'cargar serie temporal',
			onData: (items) => this.store.setSerieTemporal(items),
		});
	}

	loadDominios(): void {
		const { ventanaDias } = this.store.filters();
		this.dominiosLoader.run(this.api.getDominiosReceptores(ventanaDias), {
			action: 'cargar dominios receptores',
			onData: (items) => this.store.setDominios(items),
		});
	}

	loadCandidatos(): void {
		this.candidatosLoader.run(this.api.getCandidatosBlacklist(), {
			action: 'cargar candidatos a blacklist',
			onData: (items) => this.store.setCandidatos(items),
		});
	}
	// #endregion

	// #region Loaders
	/** Un loader por tile: cada carga es independiente y no cancela a las demás. */
	private loaderFor(setLoading: (loading: boolean) => void): Loader {
		return createLoader({ tag: 'EmailMonitoreoFacade', destroyRef: this.destroyRef, errHandler: this.errHandler, setLoading });
	}
	// #endregion

	// #region Filtros
	setVentanaDias(ventanaDias: number): void {
		this.store.setVentanaDias(ventanaDias);
		this.loadSenderStats();
		this.loadTopDestinatarios();
		this.loadDominios();
	}

	setGranularidad(granularidad: SerieTemporalGranularidad): void {
		this.store.setGranularidad(granularidad);
		this.loadSerieTemporal();
	}
	// #endregion

	// #region SignalR lifecycle
	async startHub(): Promise<void> {
		if (this.hubStarted) return;
		this.hubStarted = true;

		const subs = new Subscription();
		this.hubSubs = subs;

		subs.add(this.hub.blacklistEntryCreated$
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe(() => {
				this.store.markBlacklistEvent();
				// Refresca tile candidatos sin polling — un destinatario salió a blacklist.
				this.loadCandidatos();
			}));

		subs.add(this.hub.deferFailStatusUpdated$
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe(() => {
				// Refresca el snapshot completo del defer-fail-status.
				this.loadDeferFailStatus();
			}));

		subs.add(this.hub.candidatoBlacklistDetectado$
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe(() => {
				// Early warning — refresca tile candidatos sin polling.
				this.loadCandidatos();
			}));

		try {
			await this.hub.connect();
			this.stopDeferFailPolling();
		} catch (err) {
			logger.tagged(LOG_TAG, 'warn', 'hub_connect_failed_fallback_polling', err);
			this.startDeferFailPolling();
		}
	}

	async stopHub(): Promise<void> {
		this.hubStarted = false;
		this.hubSubs?.unsubscribe();
		this.hubSubs = null;
		this.stopDeferFailPolling();
		await this.hub.disconnect();
	}

	private startDeferFailPolling(): void {
		this.stopDeferFailPolling();
		this.deferFailPollSub = timer(DEFER_FAIL_POLL_MS, DEFER_FAIL_POLL_MS)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe(() => this.loadDeferFailStatus());
	}

	private stopDeferFailPolling(): void {
		this.deferFailPollSub?.unsubscribe();
		this.deferFailPollSub = null;
	}
	// #endregion
}
