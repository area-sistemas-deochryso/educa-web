import { Injectable, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';

import { createLoader, logger, withRetry, facadeErrorHandler, resolveErrorMessage } from '@core/helpers';
import {
	PermissionsService,
	ErrorHandlerService,
	SwService,
	WalCrossTabRefetchService,
	WalFacadeHelper,
	UsuarioBusqueda,
} from '@core/services';
import { environment } from '@config';
import { UI_SUMMARIES } from '@app/shared/constants';

import { PermissionsUsersStore } from './permisos-usuarios.store';

@Injectable({ providedIn: 'root' })
export class PermissionsUsersDataFacade {
	private store = inject(PermissionsUsersStore);
	private api = inject(PermissionsService);
	private wal = inject(WalFacadeHelper);
	private errorHandler = inject(ErrorHandlerService);
	private swService = inject(SwService);
	private crossTabRefetch = inject(WalCrossTabRefetchService);
	private destroyRef = inject(DestroyRef);
	private readonly apiUrl = `${environment.apiUrl}/api/admin/capabilities`;
	private readonly errHandler = facadeErrorHandler({
		tag: 'PermisosUsuariosFacade',
		errorHandler: this.errorHandler,
	});
	private readonly catalogLoader = createLoader({
		tag: 'PermisosUsuariosFacade',
		destroyRef: this.destroyRef,
		errHandler: this.errHandler,
		setLoading: (loading) => this.store.setLoading(loading),
	});
	private readonly overviewLoader = createLoader({
		tag: 'PermisosUsuariosFacade',
		destroyRef: this.destroyRef,
		errHandler: this.errHandler,
		setLoading: (loading) => this.store.setLoading(loading),
	});

	constructor() {
		this.crossTabRefetch.subscribe({
			resourceType: 'usuarioCapabilities',
			refetchItems: () => this.loadCatalogAndMatrix(),
			destroyRef: this.destroyRef,
		});
	}

	readonly vm = this.store.vm;

	// #region Load
	loadCatalogAndMatrix(): void {
		this.store.clearError();

		this.catalogLoader.run(
			forkJoin({
				catalog: this.api.getCapabilityCatalog(),
				matrix: this.api.getRolCapabilityMatrix(),
			}).pipe(withRetry({ tag: 'PermisosUsuariosFacade:loadAll' })),
			{
				action: 'cargar datos de capabilities',
				onData: ({ catalog, matrix }) => {
					this.store.setCatalog(catalog);
					this.store.setMatrixRows(matrix);
				},
				onError: (err) => this.store.setError(resolveErrorMessage(err, 'No se pudieron cargar los datos de capabilities')),
				toast: { summary: UI_SUMMARIES.error, detail: 'No se pudieron cargar los datos de capabilities' },
			},
		);
	}

	refresh(): void {
		this.swService.invalidateCacheByPattern('/capabilities').then(() => {
			this.loadCatalogAndMatrix();
		});
	}
	// #endregion

	// #region User search
	searchUsers(termino: string, rol?: string): void {
		this.api.searchUsers(termino || undefined, rol)
			.pipe(
				withRetry({ tag: 'PermisosUsuariosFacade:searchUsers' }),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe({
				next: (result) => this.store.setUsuariosSugeridos(result.usuarios),
				error: (err) => {
					logger.error('Error searching users:', err);
					this.store.setUsuariosSugeridos([]);
				},
			});
	}

	selectUsuario(usuario: UsuarioBusqueda): void {
		this.store.setSelectedUsuario(usuario);
	}

	setSelectedRolId(rolId: number | null): void {
		this.store.setSelectedRolId(rolId);
		if (rolId && this.store.selectedUsuario()) {
			this.loadOverview();
		}
	}
	// #endregion

	// #region Overview
	loadOverview(): void {
		const usuario = this.store.selectedUsuario();
		const rolId = this.store.selectedRolId();
		if (!usuario || !rolId) return;

		this.overviewLoader.run(this.api.getUsuarioCapabilityOverview(usuario.id, rolId), {
			action: 'cargar overview del usuario',
			onData: (overview) => this.store.setOverview(overview),
			onError: () => this.store.setOverview(null),
			notify: false,
		});
	}
	// #endregion

	// #region Save
	saveOverrides(onSettled?: (saved: boolean) => void): void {
		const usuario = this.store.selectedUsuario();
		const rolId = this.store.selectedRolId();
		if (!usuario || !rolId) return;

		// Solo se guarda sobre el usuario/rol cuyo overview terminó de cargar; las ediciones
		// en pantalla pertenecen a ese overview y no deben viajar a otro usuario.
		const overview = this.store.overview();
		if (this.store.loading() || !overview || overview.entityId !== usuario.id || overview.rolId !== rolId) {
			onSettled?.(false);
			return;
		}

		const grants = this.store.grantIds();
		const denies = this.store.denyIds();

		this.wal.execute({
			operation: 'UPDATE',
			resourceType: 'usuarioCapabilities',
			resourceId: usuario.id,
			endpoint: `${this.apiUrl}/users/${usuario.id}/rol/${rolId}`,
			method: 'PUT',
			payload: { grants, denies },
			http$: () => this.api.setUsuarioCapabilities(usuario.id, rolId, { grants, denies }),
			onCommit: () => {
				this.errorHandler.showSuccess(UI_SUMMARIES.success, 'Overrides del usuario actualizados');
				this.loadOverview();
				onSettled?.(true);
			},
			onError: (err) => {
				this.errHandler.handle(err, 'guardar overrides del usuario');
				onSettled?.(false);
			},
			// Edición en línea: los cambios ya están en pantalla hasta el commit; nada que aplicar ni revertir.
			optimistic: { apply: () => undefined, rollback: () => undefined },
		});
	}
	// #endregion

	// #region UI
	setCapBusqueda(term: string): void {
		this.store.setCapBusqueda(term);
	}

	setSoloExcepcion(value: boolean): void {
		this.store.setSoloExcepcion(value);
	}

	setOverride(capId: number, mode: 'role' | 'grant' | 'deny'): void {
		this.store.setOverride(capId, mode);
	}

	discardChanges(): void {
		this.store.discardChanges();
	}

	resetSelection(): void {
		this.store.resetSelection();
	}
	// #endregion
}
