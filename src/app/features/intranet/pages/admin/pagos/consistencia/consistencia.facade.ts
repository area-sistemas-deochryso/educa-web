// #region Imports
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subject, catchError, debounceTime, filter, map, of, switchMap, tap } from 'rxjs';

import { downloadBlob, logger } from '@core/helpers';
import type {
	CargoSinMatriculaFila,
	CargosSinMatricula,
	ConsistenciaFiltros,
	MatriculadoSinCargoFila,
	MatriculadosSinCargo,
	PagosSalonOpcion,
} from '@data/models';
import { PagosApiService } from '../services/pagos-api.service';
import { DEFAULT_PAGE_SIZE, SEARCH_DEBOUNCE_MS } from '../utils/pagos-reports.util';
// #endregion

export type ConsistenciaVista = 'sin-cargo' | 'sin-matricula';

type Resultado =
	| { ok: true; vista: 'sin-cargo'; data: MatriculadosSinCargo; sinFiltros: boolean }
	| { ok: true; vista: 'sin-matricula'; data: CargosSinMatricula; sinFiltros: boolean }
	| { ok: false };

/**
 * Estado del reporte de consistencia matrícula ↔ cobro (P123 F5). Se provee a nivel de componente.
 * Dos listas, una a la vez: «matriculados sin cargo» (con filtro de salón) y «cargos sin matrícula» (sin salón: por
 * definición no tienen). Solo informa; no bloquea matrícula ni cobro.
 * - Política `reports`: una consulta por pausa de escritura; `switchMap` cancela la anterior (también al cambiar de lista).
 * - Cualquier cambio de lista, búsqueda o salón vuelve a la página 1. Sin reintentos (4xx/429 nunca).
 * - Sin `anio` el servidor usa el de hoy; el año que devuelve es el que se usa para generar cargos.
 */
@Injectable()
export class ConsistenciaFacade {
	private readonly api = inject(PagosApiService);
	private readonly destroyRef = inject(DestroyRef);

	private readonly request$ = new Subject<{ vista: ConsistenciaVista; filtros: ConsistenciaFiltros }>();
	private readonly search$ = new Subject<string>();

	readonly vista = signal<ConsistenciaVista>('sin-cargo');
	readonly buscar = signal('');
	readonly salonId = signal<number | null>(null);
	readonly page = signal(1);
	readonly pageSize = signal(DEFAULT_PAGE_SIZE);

	readonly sinCargo = signal<MatriculadosSinCargo | null>(null);
	readonly sinMatricula = signal<CargosSinMatricula | null>(null);
	readonly salones = signal<PagosSalonOpcion[]>([]);
	/**
	 * Las dos cifras de las tarjetas de arriba. Solo se guardan de una respuesta sin búsqueda ni salón (la cifra del
	 * conjunto completo); `null` hasta que esa lista se abre por primera vez: no se pide la otra solo para llenar la tarjeta.
	 */
	readonly conteoSinCargo = signal<number | null>(null);
	readonly conteoSinMatricula = signal<number | null>(null);
	readonly loading = signal(false);
	readonly error = signal(false);
	readonly exporting = signal(false);
	readonly exportError = signal(false);

	/** La lista de la vista activa; `null` mientras no llegó su primera respuesta. */
	readonly cargada = computed(() => (this.vista() === 'sin-cargo' ? this.sinCargo() : this.sinMatricula()));
	readonly anio = computed(() => this.sinCargo()?.anio ?? this.sinMatricula()?.anio ?? null);
	readonly filasSinCargo = computed<MatriculadoSinCargoFila[]>(() => this.sinCargo()?.filas.data ?? []);
	readonly filasSinMatricula = computed<CargoSinMatriculaFila[]>(() => this.sinMatricula()?.filas.data ?? []);
	readonly total = computed(() => this.cargada()?.filas.total ?? 0);
	/** Hay algo que descargar: con la lista fallida o vacía no (A5b-P07). */
	readonly hayFilas = computed(() => !this.error() && this.total() > 0);
	readonly first = computed(() => (this.page() - 1) * this.pageSize());
	readonly hasFilters = computed(
		() => this.buscar().trim() !== '' || (this.vista() === 'sin-cargo' && this.salonId() !== null),
	);
	/**
	 * Totales de la lista activa; si falla no se muestran, para no leer una cifra de otro filtro (A5b-P05).
	 * «sin cargo» cuenta alumnos; «sin matrícula» cuenta alumnos y cargos.
	 */
	readonly totales = computed<{ etiqueta: string; valor: number }[] | null>(() => {
		if (this.error() || !this.cargada()) return null;
		if (this.vista() === 'sin-cargo') return [{ etiqueta: 'Alumnos sin cargo', valor: this.total() }];
		const data = this.sinMatricula();
		return [
			{ etiqueta: 'Alumnos', valor: data?.alumnos ?? 0 },
			{ etiqueta: 'Cargos', valor: data?.cargos ?? 0 },
		];
	});

	constructor() {
		this.request$
			.pipe(
				tap(() => {
					this.loading.set(true);
					this.error.set(false);
				}),
				switchMap(({ vista, filtros }) => this.consultar(vista, filtros)),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe((result) => {
				this.loading.set(false);
				if (!result.ok) {
					this.error.set(true);
					return;
				}
				if (result.vista === 'sin-cargo') {
					this.sinCargo.set(result.data);
					if (result.sinFiltros) this.conteoSinCargo.set(result.data.total);
					this.salones.set(result.data.salones);
				} else {
					this.sinMatricula.set(result.data);
					if (result.sinFiltros) this.conteoSinMatricula.set(result.data.cargos);
				}
			});

		this.search$
			// Se compara con lo ya consultado (no con el último valor emitido): tras «Quitar filtros» se puede volver a escribir lo mismo.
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

	setVista(vista: ConsistenciaVista): void {
		if (vista === this.vista()) return;
		this.vista.set(vista);
		// Las filas guardadas de esa lista son de otro filtro: se vacían para que salga el esqueleto, no filas que ya no corresponden (A5b-P04).
		if (vista === 'sin-cargo') this.sinCargo.set(null);
		else this.sinMatricula.set(null);
		this.reloadFromFirstPage();
	}

	setSalon(salonId: number | null): void {
		this.salonId.set(salonId);
		this.reloadFromFirstPage();
	}

	/** «Quitar filtros»: vuelve a la lista completa sin esperar la pausa de escritura (A5b-P06). */
	limpiarFiltros(): void {
		this.buscar.set('');
		this.salonId.set(null);
		this.reloadFromFirstPage();
	}

	setPage(page: number, pageSize: number): void {
		this.page.set(page);
		this.pageSize.set(pageSize);
		this.reload();
	}

	reload(): void {
		const vista = this.vista();
		this.request$.next({
			vista,
			filtros: {
				buscar: this.buscar(),
				salonId: vista === 'sin-cargo' ? this.salonId() : null,
				page: this.page(),
				pageSize: this.pageSize(),
			},
		});
	}

	/** Descarga la lista activa con los filtros vigentes, sin paginar. */
	exportExcel(): void {
		if (this.exporting()) return;
		this.exporting.set(true);
		this.exportError.set(false);
		const buscar = this.buscar();
		const descarga$ =
			this.vista() === 'sin-cargo'
				? this.api.matriculadosSinCargoExcel({ buscar, salonId: this.salonId() })
				: this.api.cargosSinMatriculaExcel({ buscar });
		descarga$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
			next: ({ blob, fileName }) => {
				downloadBlob(blob, fileName);
				this.exporting.set(false);
			},
			error: (err: unknown) => {
				logger.error('[ConsistenciaFacade] Error al descargar la lista', err);
				this.exporting.set(false);
				this.exportError.set(true);
			},
		});
	}

	private reloadFromFirstPage(): void {
		// El error de descarga era de otra lista o de otro filtro.
		this.exportError.set(false);
		this.page.set(1);
		this.reload();
	}

	private consultar(vista: ConsistenciaVista, filtros: ConsistenciaFiltros): Observable<Resultado> {
		const falla = (err: unknown): Observable<Resultado> => {
			logger.error('[ConsistenciaFacade] Error al cargar el reporte de consistencia', err);
			return of<Resultado>({ ok: false });
		};
		const sinBuscar = (filtros.buscar ?? '').trim() === '';
		return vista === 'sin-cargo'
			? this.api.matriculadosSinCargo(filtros).pipe(
					map((data): Resultado => ({ ok: true, vista: 'sin-cargo', data, sinFiltros: sinBuscar && (filtros.salonId ?? null) === null })),
					catchError(falla),
				)
			: this.api.cargosSinMatricula(filtros).pipe(
					map((data): Resultado => ({ ok: true, vista: 'sin-matricula', data, sinFiltros: sinBuscar })),
					catchError(falla),
				);
	}
}
