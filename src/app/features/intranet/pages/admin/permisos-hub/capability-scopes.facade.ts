import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';

import { createLoader, facadeErrorHandler, withRetry } from '@core/helpers';
import { ErrorHandlerService } from '@core/services/error';
import { PermissionsService, type CapabilityScope } from '@core/services/permissions';

@Injectable({ providedIn: 'root' })
export class CapabilityScopesFacade {
	private readonly api = inject(PermissionsService);
	private readonly _scopes = signal<ReadonlyMap<string, CapabilityScope>>(new Map());
	private readonly _loading = signal(false);
	private readonly _error = signal<string | null>(null);
	private loaded = false;

	private readonly loader = createLoader({
		tag: 'CapabilityScopesFacade',
		destroyRef: inject(DestroyRef),
		errHandler: facadeErrorHandler({ tag: 'CapabilityScopesFacade', errorHandler: inject(ErrorHandlerService) }),
		setLoading: (loading) => this._loading.set(loading),
	});

	/** Alcance por código de capability. */
	readonly scopes = this._scopes.asReadonly();
	readonly loading = this._loading.asReadonly();
	readonly error = this._error.asReadonly();
	readonly isLoaded = computed(() => this._scopes().size > 0);

	/** Idempotente: no recarga si ya cargó ni si hay una carga en curso. */
	load(): void {
		if (this.loaded || this._loading()) return;
		this._error.set(null);

		this.loader.run(this.api.getCapabilityScopes().pipe(withRetry({ tag: 'CapabilityScopesFacade:load' })), {
			action: 'cargar el alcance de las capabilities',
			onData: (items) => {
				this._scopes.set(new Map(items.map((s) => [s.codigo, s])));
				this.loaded = true;
			},
			onError: () => this._error.set('No se pudo cargar el alcance de las capabilities'),
			notify: false,
		});
	}
}
