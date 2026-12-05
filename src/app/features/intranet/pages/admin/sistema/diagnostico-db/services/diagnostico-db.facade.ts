import { DestroyRef, Injectable, inject } from '@angular/core';

import { createLoader, facadeErrorHandler, type Loader } from '@core/helpers';
import { ErrorHandlerService } from '@core/services/error';

import { DiagnosticoDbService } from './diagnostico-db.service';
import { DiagnosticoDbStore } from './diagnostico-db.store';

const RESOURCE_STATS_LAST_MINUTES = 60;
const POLL_INTERVAL_MS = 30_000;

@Injectable({ providedIn: 'root' })
export class DiagnosticoDbFacade {
	// #region Dependencias
	private readonly api = inject(DiagnosticoDbService);
	private readonly store = inject(DiagnosticoDbStore);
	private readonly destroyRef = inject(DestroyRef);

	private readonly errHandler = facadeErrorHandler({ tag: 'DiagnosticoDbFacade', errorHandler: inject(ErrorHandlerService) });
	private readonly resourceStatsLoader = this.loaderFor((loading) => this.store.setResourceStatsLoading(loading));
	private readonly topQueriesLoader = this.loaderFor((loading) => this.store.setTopQueriesLoading(loading));
	private readonly activeBlockingLoader = this.loaderFor((loading) => this.store.setActiveBlockingLoading(loading));
	private readonly storageLoader = this.loaderFor((loading) => this.store.setStorageLoading(loading));
	private readonly tableSizesLoader = this.loaderFor((loading) => this.store.setTableSizesLoading(loading));
	private readonly missingIndexesLoader = this.loaderFor((loading) => this.store.setMissingIndexesLoading(loading));
	private readonly indexFragmentationLoader = this.loaderFor((loading) => this.store.setIndexFragmentationLoading(loading));
	private readonly unusedIndexesLoader = this.loaderFor((loading) => this.store.setUnusedIndexesLoading(loading));
	private readonly identityValuesLoader = this.loaderFor((loading) => this.store.setIdentityValuesLoading(loading));

	private pollHandle: ReturnType<typeof setInterval> | null = null;
	// #endregion

	// #region Estado expuesto
	readonly resourceStatsVm = this.store.resourceStatsVm;
	readonly topQueriesVm = this.store.topQueriesVm;
	readonly activeBlockingVm = this.store.activeBlockingVm;
	readonly storageVm = this.store.storageVm;
	readonly tableSizesVm = this.store.tableSizesVm;
	readonly missingIndexesVm = this.store.missingIndexesVm;
	readonly indexFragmentationVm = this.store.indexFragmentationVm;
	readonly unusedIndexesVm = this.store.unusedIndexesVm;
	readonly identityValuesVm = this.store.identityValuesVm;
	// #endregion

	constructor() {
		this.destroyRef.onDestroy(() => this.stopPolling());
	}

	// #region Comandos públicos
	init(): void {
		this.loadResourceStats();
		this.loadTopQueries();
		this.loadActiveBlocking();
		this.loadStorage();
		this.loadTableSizes();
		this.loadMissingIndexes();
		this.loadIndexFragmentation();
		this.loadUnusedIndexes();
		this.loadIdentityValues();
		this.startPolling();
	}

	loadResourceStats(): void {
		this.resourceStatsLoader.run(this.api.getResourceStats(RESOURCE_STATS_LAST_MINUTES), {
			action: 'cargar el uso de recursos',
			onData: (data) => this.store.setResourceStats(data),
			onError: () => this.store.setResourceStatsError('No se pudo cargar el uso de recursos'),
			notify: false,
		});
	}

	loadTopQueries(top = 10): void {
		this.topQueriesLoader.run(this.api.getTopQueries(top), {
			action: 'cargar el top de consultas',
			onData: (data) => this.store.setTopQueries(data),
			onError: () => this.store.setTopQueriesError('No se pudo cargar el top de consultas'),
			notify: false,
		});
	}

	loadActiveBlocking(): void {
		this.activeBlockingLoader.run(this.api.getActiveBlocking(), {
			action: 'cargar los bloqueos activos',
			onData: (data) => this.store.setActiveBlocking(data),
			onError: () => this.store.setActiveBlockingError('No se pudo cargar los bloqueos activos'),
			notify: false,
		});
	}

	loadStorage(): void {
		this.storageLoader.run(this.api.getStorage(), {
			action: 'cargar el estado del almacenamiento',
			onData: (data) => this.store.setStorage(data),
			onError: () => this.store.setStorageError('No se pudo cargar el estado del almacenamiento'),
			notify: false,
		});
	}

	loadTableSizes(): void {
		this.tableSizesLoader.run(this.api.getTableSizes(), {
			action: 'cargar el tamaño de las tablas',
			onData: (data) => this.store.setTableSizes(data),
			onError: () => this.store.setTableSizesError('No se pudo cargar el tamaño de las tablas'),
			notify: false,
		});
	}

	loadMissingIndexes(): void {
		this.missingIndexesLoader.run(this.api.getMissingIndexes(), {
			action: 'cargar los índices sugeridos',
			onData: (data) => this.store.setMissingIndexes(data),
			onError: () => this.store.setMissingIndexesError('No se pudo cargar los índices sugeridos'),
			notify: false,
		});
	}

	loadIndexFragmentation(): void {
		this.indexFragmentationLoader.run(this.api.getIndexFragmentation(), {
			action: 'cargar la fragmentación de índices',
			onData: (data) => this.store.setIndexFragmentation(data),
			onError: () => this.store.setIndexFragmentationError('No se pudo cargar la fragmentación de índices'),
			notify: false,
		});
	}

	loadUnusedIndexes(): void {
		this.unusedIndexesLoader.run(this.api.getUnusedIndexes(), {
			action: 'cargar los índices sin uso',
			onData: (data) => this.store.setUnusedIndexes(data),
			onError: () => this.store.setUnusedIndexesError('No se pudo cargar los índices sin uso'),
			notify: false,
		});
	}

	loadIdentityValues(): void {
		this.identityValuesLoader.run(this.api.getIdentityValues(), {
			action: 'cargar los valores de identidad',
			onData: (data) => this.store.setIdentityValues(data),
			onError: () => this.store.setIdentityValuesError('No se pudo cargar los valores de identidad'),
			notify: false,
		});
	}
	// #endregion

	// #region Loaders
	/** Un loader por widget: cada carga es independiente y no cancela a las demás. */
	private loaderFor(setLoading: (loading: boolean) => void): Loader {
		return createLoader({ tag: 'DiagnosticoDbFacade', destroyRef: this.destroyRef, errHandler: this.errHandler, setLoading });
	}
	// #endregion

	// #region Polling — resource stats + active blocking, cada 30s
	private startPolling(): void {
		if (this.pollHandle) return;
		this.pollHandle = setInterval(() => {
			this.loadResourceStats();
			this.loadActiveBlocking();
		}, POLL_INTERVAL_MS);
	}

	private stopPolling(): void {
		if (this.pollHandle) {
			clearInterval(this.pollHandle);
			this.pollHandle = null;
		}
	}
	// #endregion
}
