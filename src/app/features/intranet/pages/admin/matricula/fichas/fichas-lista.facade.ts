// #region Imports
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, debounceTime, filter, firstValueFrom, map, of, switchMap, tap } from 'rxjs';

import { logger } from '@core/helpers';
import type { FichaFiltros, FichaLista, FichaSituacion } from '@data/models';
import { FichasApiService } from '../services/fichas-api.service';
import { DEFAULT_PAGE_SIZE, SEARCH_DEBOUNCE_MS } from '../../pagos/utils/pagos-reports.util';
import { type AccionFicha, type ErrorHttpFicha, mensajeDeErrorFicha } from './fichas-lista.logic';
// #endregion

type ListaResult = { ok: true; data: FichaLista } | { ok: false };

/**
 * Estado de la lista de fichas (xrepo-125 F3). Se provee a nivel de componente.
 * - Una consulta por pausa de escritura; `switchMap` cancela la anterior. 4xx/429 nunca se reintentan.
 * - Cualquier cambio de búsqueda, año o situación vuelve a la página 1.
 * - La búsqueda puede ser un documento: ni el texto ni los resultados se registran en logs (INV-PG21).
 * - Descartar y reabrir son server-confirmed: la fila no cambia hasta que el servidor responde, y siempre se recarga
 *   la lista después (también ante un error), porque la fila mostrada puede ser vieja.
 */
@Injectable()
export class FichasListaFacade {
	private readonly api = inject(FichasApiService);
	private readonly destroyRef = inject(DestroyRef);

	private readonly request$ = new Subject<FichaFiltros>();
	private readonly search$ = new Subject<string>();

	readonly buscar = signal('');
	readonly anio = signal<number | null>(null);
	readonly situacion = signal<FichaSituacion | null>(null);
	readonly page = signal(1);
	readonly pageSize = signal(DEFAULT_PAGE_SIZE);

	readonly data = signal<FichaLista | null>(null);
	readonly loading = signal(false);
	readonly error = signal(false);

	/** Ficha con una acción en curso (descartar/reabrir): su botón no admite un segundo clic. */
	readonly accionEn = signal<number | null>(null);
	readonly mensajeAccion = signal<string | null>(null);

	readonly filas = computed(() => this.data()?.data ?? []);
	readonly total = computed(() => this.data()?.total ?? 0);
	readonly first = computed(() => (this.page() - 1) * this.pageSize());
	readonly hasFilters = computed(
		() => this.buscar().trim() !== '' || this.anio() !== null || this.situacion() !== null,
	);

	constructor() {
		this.request$
			.pipe(
				tap(() => {
					this.loading.set(true);
					this.error.set(false);
				}),
				switchMap((filtros) =>
					this.api.listar(filtros).pipe(
						map((data): ListaResult => ({ ok: true, data })),
						catchError((err: unknown) => {
							logger.error('[FichasListaFacade] Error al cargar la lista de fichas', err);
							return of<ListaResult>({ ok: false });
						}),
					),
				),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe((result) => {
				this.loading.set(false);
				if (!result.ok) {
					this.error.set(true);
					return;
				}
				this.data.set(result.data);
			});

		this.search$
			// Se compara con lo ya consultado: tras «Quitar filtros» se puede volver a escribir lo mismo.
			.pipe(
				debounceTime(SEARCH_DEBOUNCE_MS),
				filter((text) => text !== this.buscar()),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe((text) => {
				this.buscar.set(text);
				this.reloadFromFirstPage();
			});
	}

	/** Entrada de texto cruda: se consulta una sola vez tras la pausa. */
	onSearchInput(text: string): void {
		this.search$.next(text.trim());
	}

	setAnio(anio: number | null): void {
		this.anio.set(anio);
		this.reloadFromFirstPage();
	}

	setSituacion(situacion: FichaSituacion | null): void {
		this.situacion.set(situacion);
		this.reloadFromFirstPage();
	}

	/** «Quitar filtros»: vuelve a la lista completa sin esperar la pausa de escritura. */
	limpiarFiltros(): void {
		this.buscar.set('');
		this.anio.set(null);
		this.situacion.set(null);
		this.reloadFromFirstPage();
	}

	setPage(page: number, pageSize: number): void {
		this.page.set(page);
		this.pageSize.set(pageSize);
		this.reload();
	}

	reload(): void {
		this.request$.next({
			anio: this.anio(),
			situacion: this.situacion(),
			buscar: this.buscar(),
			page: this.page(),
			pageSize: this.pageSize(),
		});
	}

	descartar(id: number): Promise<void> {
		return this.ejecutar(id, 'descartar', () => firstValueFrom(this.api.descartar(id)));
	}

	reabrir(id: number): Promise<void> {
		return this.ejecutar(id, 'reabrir', () => firstValueFrom(this.api.reabrir(id)));
	}

	private async ejecutar(id: number, accion: AccionFicha, llamada: () => Promise<unknown>): Promise<void> {
		if (this.accionEn() !== null) return;
		this.accionEn.set(id);
		this.mensajeAccion.set(null);
		try {
			await llamada();
		} catch (err) {
			logger.error(`[FichasListaFacade] Error al ${accion} una ficha`, (err as ErrorHttpFicha).status);
			this.mensajeAccion.set(mensajeDeErrorFicha(err as ErrorHttpFicha, accion));
		} finally {
			this.accionEn.set(null);
			this.reload();
		}
	}

	private reloadFromFirstPage(): void {
		this.page.set(1);
		this.reload();
	}
}
