/* eslint-disable max-lines -- Razón: data facade de usuarios cohesivo (carga + filtros + búsqueda + cache refresh cross-tab). Partirlo fragmentaría el pipeline de forkJoin sin ganancia real. */
import { DestroyRef, Injectable, effect, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, debounceTime, distinctUntilChanged, filter, map, switchMap, tap } from 'rxjs/operators';
import { Observable, forkJoin, from, of, Subject } from 'rxjs';

import { ErrorHandlerService, SwService, WalFacadeHelper, WalCrossTabRefetchService } from '@core/services';
import { createLoader, logger, withRetry, facadeErrorHandler, type FacadeErrorHandler, type Loader } from '@core/helpers';
import { UI_ADMIN_ERROR_DETAILS } from '@app/shared/constants';
import { PERSONAL_ROLES, RoleTab, SedeSimpleDto, UsuarioLista, UsuariosEstadisticas } from '../models';
import type { PaginatedResponse } from '@shared/models';
import { UsersService } from './usuarios.service';
import { UsersStore } from './usuarios.store';
import { SedesApiService } from './sedes-api.service';
import { ClassroomsApiService } from '@features/intranet/pages/admin/schedules/services/salones-api.service';
import { SalonListDto } from '@features/intranet/pages/admin/schedules/models/salon.interface';

/**
 * Facade for data loading, search, filtering, and cache refresh.
 * Handles the read side of usuarios management.
 */
@Injectable({ providedIn: 'root' })
export class UsersDataFacade {
	private usuariosService = inject(UsersService);
	private salonesApi = inject(ClassroomsApiService);
	private sedesApi = inject(SedesApiService);
	private store = inject(UsersStore);
	private errorHandler = inject(ErrorHandlerService);
	private swService = inject(SwService);
	private walService = inject(WalFacadeHelper);
	private crossTabRefetch = inject(WalCrossTabRefetchService);
	private destroyRef = inject(DestroyRef);
	private errHandler: FacadeErrorHandler = facadeErrorHandler({
		tag: 'UsersDataFacade',
		errorHandler: this.errorHandler,
	});
	// Un loader por carga: no se cancelan entre sí (el guard de items resuelve las respuestas viejas).
	private readonly dataLoader = this.loaderFor((v) => this.store.setLoading(v));
	private readonly refreshLoader = this.loaderFor((v) => this.store.setLoading(v));
	// Refetch post-CRUD / cross-tab: sin indicador visible (no enciende ni apaga `loading`).
	private readonly silentRefreshLoader = this.loaderFor(() => {});
	private readonly searchTrigger$ = new Subject<string>();
	// Timestamp de última mutación CRUD para ignorar cache updates stale
	private lastCrudMutationTime = 0;
	private static readonly CACHE_COOLDOWN_MS = 3000;

	/**
	 * Guard de stale-response: `loadData()`, `refreshUsuariosOnly()` y el pipeline
	 * de búsqueda escriben `store.setItems()` de forma independiente (sin
	 * cancelarse entre sí). Cada request de lista de usuarios reserva un id
	 * incremental antes de disparar la llamada; al resolver, solo escribe el
	 * store si sigue siendo la última request emitida (evita que una respuesta
	 * lenta y desactualizada pise el resultado de una búsqueda más reciente).
	 */
	private latestItemsRequestId = 0;

	private beginItemsRequest(): number {
		return ++this.latestItemsRequestId;
	}

	private isCurrentItemsRequest(requestId: number): boolean {
		return requestId === this.latestItemsRequestId;
	}

	private loaderFor(setLoading: (loading: boolean) => void): Loader {
		return createLoader({
			tag: 'UsersDataFacade',
			destroyRef: this.destroyRef,
			errHandler: this.errHandler,
			setLoading,
		});
	}

	// Expone ViewModel del store
	readonly vm = this.store.vm;

	constructor() {
		this.setupSearchPipeline();
		this.setupCacheRefresh();
		this.setupRefreshOnCrudCommit();
		this.crossTabRefetch.subscribe({
			resourceType: 'usuarios',
			refetchItems: () => this.refreshUsuariosOnly(true),
			refetchStats: () => this.refreshEstadisticasOnly(),
			destroyRef: this.destroyRef,
		});
	}

	// #region Data Loading

	loadData(): void {
		this.store.setShowSkeletons(true);
		this.store.setStatsReady(false);
		this.store.setTableReady(false);
		this.store.clearError();

		const page = this.store.page();
		const pageSize = this.store.pageSize();
		const itemsRequestId = this.beginItemsRequest();

		const source$ = forkJoin({
			estadisticas: this.usuariosService.obtenerEstadisticas().pipe(
				withRetry({ tag: 'UsuariosDataFacade:loadEstadisticas' }),
				catchError((err) => {
					this.errHandler.handle(err, 'cargar estadísticas de usuarios');
					return of(null);
				}),
			),
			salones: this.salonesApi.listar().pipe(
				withRetry({ tag: 'UsuariosDataFacade:loadSalones' }),
				catchError((err) => {
					this.errHandler.handle(err, 'cargar salones');
					return of([] as SalonListDto[]);
				}),
			),
			sedes: this.sedesApi.listar().pipe(
				withRetry({ tag: 'UsuariosDataFacade:loadSedes' }),
				catchError((err) => {
					this.errHandler.handle(err, 'cargar sedes');
					return of([] as SedeSimpleDto[]);
				}),
			),
			usuarios: this.fetchUsuarios(page, this.store.searchTerm() || undefined).pipe(
				withRetry({ tag: 'UsuariosDataFacade:loadUsuarios' }),
				catchError((err) => {
					this.errHandler.handle(err, 'cargar usuarios');
					this.store.setError(UI_ADMIN_ERROR_DETAILS.loadUsuarios);
					return of({
						data: [] as UsuarioLista[],
						total: 0,
						page,
						pageSize,
						totalPages: 0,
						hasNextPage: false,
						hasPreviousPage: false,
					});
				}),
			),
		});

		// Cada rama degrada con su propio catchError: el forkJoin no falla, por eso no hay `onError`.
		this.dataLoader.run(source$, {
			action: 'cargar usuarios',
			notify: false,
			onData: ({ estadisticas, salones, sedes, usuarios }) => {
				if (estadisticas) {
					this.store.setEstadisticas(estadisticas);
				}
				this.store.setStatsReady(true);

				this.store.setSalones(salones);
				this.store.setSalonesFilter(salones);
				this.store.setSedes(sedes);

				if (this.isCurrentItemsRequest(itemsRequestId)) {
					this.store.setItems(usuarios.data);
					this.store.setPaginationData(usuarios.page, usuarios.pageSize, usuarios.total);
				}
				this.store.setTableReady(true);

				setTimeout(() => {
					this.store.setShowSkeletons(false);
				}, 50);
			},
		});
	}

	refresh(): void {
		// Invalidar cache SW para garantizar datos frescos del servidor
		this.swService.invalidateCacheByPattern('/usuarios').then(() => {
			this.loadData();
		});
	}

	/** Cargar una pagina especifica (llamado desde onLazyLoad de p-table) */
	loadPage(page: number, pageSize: number, sortField?: string | null, sortOrder?: 'asc' | 'desc' | null): void {
		this.store.setPage(page);
		this.store.setPageSize(pageSize);
		// Sin orden explícito se conserva el vigente (por defecto, el del selector).
		if (sortField !== undefined || sortOrder !== undefined) {
			this.store.setSort(sortField ?? this.store.sortField(), sortOrder ?? this.store.sortOrder());
		}
		this.refreshUsuariosOnly();
	}

	// #endregion
	// #region Filters

	/**
	 * Busqueda server-side con debounce via RxJS Subject.
	 * El usuario escribe -> Subject emite -> debounceTime(300) -> distinctUntilChanged -> switchMap a API.
	 */
	setSearchTerm(term: string): void {
		this.store.setSearchTerm(term);
		this.searchTrigger$.next(term);
	}

	setActiveTab(tab: RoleTab): void {
		this.store.setActiveTab(tab);
		const rolMap: Record<string, string | null> = {
			estudiantes: 'Estudiante',
			profesores: 'Profesor',
		};
		this.store.setFilterRol(tab ? (rolMap[tab] ?? null) : null);
		if (tab !== 'estudiantes') this.store.setFilterSinCorreoApoderado(false);
		this.store.setPage(1);
		this.refreshUsuariosOnly();
	}

	setFilterRol(rol: string | null): void {
		this.store.setFilterRol(rol);
		this.store.setPage(1);
		this.refreshUsuariosOnly();
	}

	setFilterEstado(estado: boolean | null): void {
		this.store.setFilterEstado(estado);
		this.store.setPage(1);
		this.refreshUsuariosOnly();
	}

	setFilterSalonId(salonId: number | null): void {
		this.store.setFilterSalonId(salonId);
		this.store.setPage(1);
		this.refreshUsuariosOnly();
	}

	setFilterSinCorreoApoderado(value: boolean): void {
		this.store.setFilterSinCorreoApoderado(value);
		this.store.setPage(1);
		this.refreshUsuariosOnly();
	}

	setSort(field: string, order: 'asc' | 'desc'): void {
		this.store.setSort(field, order);
		this.store.setPage(1);
		this.refreshUsuariosOnly();
	}

	clearFilters(): void {
		this.store.clearFiltros();
		this.refreshUsuariosOnly();
	}

	// #endregion
	// #region Private Helpers

	/**
	 * Una página de personas con los filtros vigentes del store.
	 * «Personal» sin cargo elegido no existe como rol en el servidor (el filtro es de un solo rol): se pide cada
	 * cargo y se unen aquí; son pocas personas, así que ordenar y paginar en memoria no pesa.
	 */
	private fetchUsuarios(page: number, search: string | undefined): Observable<PaginatedResponse<UsuarioLista>> {
		const pageSize = this.store.pageSize();
		const rol = this.store.filterRol() ?? undefined;
		const estado = (this.store.filterEstado() as boolean | null) ?? undefined;
		const salonId = this.store.filterSalonId() ?? undefined;
		const sortField = this.store.sortField();
		const sortOrder = this.store.sortOrder();
		const sinCorreoApoderado = this.store.filterSinCorreoApoderado() || undefined;

		if (this.store.activeTab() === 'admin' && !rol) {
			return forkJoin(
				PERSONAL_ROLES.map((cargo) =>
					this.usuariosService.listarUsuariosPaginado(1, 100, cargo.rol, estado, search, undefined, sortField, sortOrder),
				),
			).pipe(
				map((paginas) => {
					const todos = paginas.flatMap((p) => p.data);
					todos.sort((a, b) => compareUsuarios(a, b, sortField, sortOrder));
					const first = (page - 1) * pageSize;
					const total = todos.length;
					const totalPages = Math.max(1, Math.ceil(total / pageSize));
					return {
						data: todos.slice(first, first + pageSize),
						total,
						page,
						pageSize,
						totalPages,
						hasNextPage: page < totalPages,
						hasPreviousPage: page > 1,
					};
				}),
			);
		}

		return this.usuariosService.listarUsuariosPaginado(page, pageSize, rol, estado, search, salonId, sortField, sortOrder, sinCorreoApoderado);
	}

	/**
	 * Refresh solo la lista de usuarios paginada (sin resetear skeletons ni estadisticas).
	 * @param silent - Si true, no muestra loading en la tabla (para refetch post-CRUD sin interrumpir UX)
	 */
	refreshUsuariosOnly(silent = false): void {
		const page = this.store.page();
		const pageSize = this.store.pageSize();
		const itemsRequestId = this.beginItemsRequest();

		const source$ = this.fetchUsuarios(page, this.store.searchTerm() || undefined)
			.pipe(
				withRetry({ tag: 'UsuariosDataFacade:refreshUsuariosOnly' }),
				catchError((err) => {
					this.errHandler.handle(err, 'cargar usuarios');
					this.store.setError(UI_ADMIN_ERROR_DETAILS.loadUsuarios);
					return of({
						data: [] as UsuarioLista[],
						total: 0,
						page,
						pageSize,
						totalPages: 0,
						hasNextPage: false,
						hasPreviousPage: false,
					});
				}),
			);

		// El error ya se degrada en el catchError del source$ (toast + setError): el loader solo orquesta el loading.
		(silent ? this.silentRefreshLoader : this.refreshLoader).run(source$, {
			action: 'cargar usuarios',
			notify: false,
			onData: (result) => {
				if (this.isCurrentItemsRequest(itemsRequestId)) {
					this.store.setItems(result.data);
					this.store.setPaginationData(result.page, result.pageSize, result.total);
				}
			},
		});
	}

	/**
	 * Refresh solo el contador de estadísticas (para refetch cross-tab tras
	 * commit del leader, que cambió count en otras pestañas).
	 */
	refreshEstadisticasOnly(): void {
		this.usuariosService
			.obtenerEstadisticas()
			.pipe(
				withRetry({ tag: 'UsuariosDataFacade:refreshEstadisticasOnly' }),
				catchError((err) => {
					this.errHandler.handle(err, 'refrescar estadísticas');
					return of(null);
				}),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe((stats) => {
				if (stats) this.store.setEstadisticas(stats as UsuariosEstadisticas);
			});
	}

	/**
	 * Marca que una mutación CRUD acaba de ocurrir.
	 * Esto evita que cacheUpdated$ sobreescriba datos optimistas con cache stale.
	 */
	markCrudMutation(): void {
		this.lastCrudMutationTime = Date.now();
	}

	/** Wire refresh so CrudFacade can trigger refresh without circular dependency */
	private setupRefreshOnCrudCommit(): void {
		effect(() => {
			const counter = this.store.refreshCounter();
			if (counter > 0) {
				this.lastCrudMutationTime = Date.now();
				// El interceptor swCacheInvalidationInterceptor invalida el cache del SW
				// de forma asíncrona (tap sin await). Forzamos la invalidación aquí antes
				// del refetch para evitar que el GET pegue contra cache stale y pierda
				// los registros recién creados. Silent=true: sin loading visible.
				this.swService.invalidateCacheByPattern('/usuarios').then(() => {
					this.refreshUsuariosOnly(true);
				});
			}
		});
	}

	/**
	 * Pipeline de busqueda server-side:
	 * searchTrigger$ -> debounceTime(300ms) -> distinctUntilChanged -> switchMap(API)
	 */
	private setupSearchPipeline(): void {
		this.searchTrigger$
			.pipe(
				debounceTime(300),
				distinctUntilChanged(),
				tap(() => {
					this.store.setPage(1);
					this.store.setLoading(true);
				}),
				switchMap((search) => {
					const page = 1;
					const pageSize = this.store.pageSize();
					const itemsRequestId = this.beginItemsRequest();

					return this.fetchUsuarios(page, search || undefined)
						.pipe(
							withRetry({ tag: 'UsuariosDataFacade:searchUsuarios' }),
							catchError((err) => {
								this.errHandler.handle(err, 'buscar usuarios');
								this.store.setError(UI_ADMIN_ERROR_DETAILS.loadUsuarios);
								return of({
									data: [] as UsuarioLista[],
									total: 0,
									page,
									pageSize,
									totalPages: 0,
									hasNextPage: false,
									hasPreviousPage: false,
								});
							}),
							map((result) => ({ result, itemsRequestId })),
						);
				}),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe(({ result, itemsRequestId }) => {
				if (this.isCurrentItemsRequest(itemsRequestId)) {
					this.store.setItems(result.data);
					this.store.setPaginationData(result.page, result.pageSize, result.total);
				}
				this.store.setLoading(false);
			});
	}

	/**
	 * Auto-refresh cuando el SW detecta datos nuevos del servidor (SWR).
	 * Skips update if WAL has pending mutations or if a CRUD mutation just happened
	 * (cooldown) to avoid overwriting optimistic state with stale cache.
	 */
	private setupCacheRefresh(): void {
		const isInCooldown = () =>
			Date.now() - this.lastCrudMutationTime < UsersDataFacade.CACHE_COOLDOWN_MS;

		this.swService.cacheUpdated$
			.pipe(
				filter(
					(event) =>
						event.url.includes('/usuarios') && !event.url.includes('estadisticas'),
				),
				filter(() => !isInCooldown()),
				switchMap((event) =>
					from(this.walService.hasPendingForResource('usuarios')).pipe(
						filter((hasPending) => !hasPending),
						switchMap(() => of(event)),
					),
				),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe((event) => {
				logger.log('[UsuariosDataFacade] Lista usuarios actualizada desde SW');
				const data = event.data;

				if (data && typeof data === 'object' && 'data' in data && 'total' in data) {
					const paginated = data as { data: UsuarioLista[]; total: number; page: number; pageSize: number };
					this.store.setItems(paginated.data);
					this.store.setPaginationData(paginated.page, paginated.pageSize, paginated.total);
				} else if (Array.isArray(data)) {
					this.store.setItems(data);
				} else {
					logger.warn('[UsuariosDataFacade] Formato de cache inesperado, ignorando');
				}
			});

		this.swService.cacheUpdated$
			.pipe(
				filter((event) => event.url.includes('/usuarios/estadisticas')),
				filter(() => !isInCooldown()),
				switchMap((event) =>
					from(this.walService.hasPendingForResource('usuarios')).pipe(
						filter((hasPending) => !hasPending),
						switchMap(() => of(event)),
					),
				),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe((event) => {
				logger.log('[UsuariosDataFacade] Estadisticas actualizadas desde SW');
				this.store.setEstadisticas(event.data as UsuariosEstadisticas);
			});
	}

	// #endregion
}

/** Orden en memoria del listado unido de personal; el mismo criterio que el servidor (nombre por defecto). */
function compareUsuarios(a: UsuarioLista, b: UsuarioLista, sortField: string | null, sortOrder: 'asc' | 'desc' | null): number {
	const direction = sortOrder === 'desc' ? -1 : 1;
	if (sortField === 'fechaRegistro') return direction * a.fechaRegistro.localeCompare(b.fechaRegistro);
	if (sortField === 'rol') return direction * a.rol.localeCompare(b.rol, 'es') || a.nombreCompleto.localeCompare(b.nombreCompleto, 'es');
	return direction * a.nombreCompleto.localeCompare(b.nombreCompleto, 'es');
}
