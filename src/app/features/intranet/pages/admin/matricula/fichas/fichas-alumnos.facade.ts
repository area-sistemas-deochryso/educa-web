// #region Imports
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, debounceTime, filter, firstValueFrom, map, of, switchMap, tap } from 'rxjs';

import { logger } from '@core/helpers';
import type { FichaAlumnoEstado, FichaAlumnosLista, FichaPeriodo, SedeFicha } from '@data/models';
import { GradosService } from '@features/intranet/pages/admin/cursos/services';
import { FichasApiService } from '../services/fichas-api.service';
import { DEFAULT_PAGE_SIZE, SEARCH_DEBOUNCE_MS } from '../../pagos/utils/pagos-reports.util';
import { type ErrorHttpAbrir, aniosAlumnos, mensajeDeErrorAbrir } from './fichas-alumnos.logic';
// #endregion

type ListaResult = { ok: true; data: FichaAlumnosLista } | { ok: false };

export interface OpcionGradoFiltro {
	id: number;
	nombre: string;
}

/**
 * Estado de la lista de fichas de alumnos (xrepo-125 F9). Se provee a nivel de componente.
 * - Una consulta por pausa de escritura; `switchMap` cancela la anterior. 4xx/429 nunca se reintentan.
 * - Cualquier cambio de filtro vuelve a la página 1. Año y periodo son obligatorios: la ficha es por alumno, año y periodo.
 * - El nombre del alumno puede viajar en la búsqueda: ni el texto ni los resultados se registran en logs (INV-PG21).
 * - Abrir la ficha de un alumno sin ficha la crea precargada en el servidor (idempotente): se espera la respuesta.
 */
@Injectable()
export class FichasAlumnosFacade {
	private readonly api = inject(FichasApiService);
	private readonly gradosService = inject(GradosService);
	private readonly destroyRef = inject(DestroyRef);

	private readonly request$ = new Subject<void>();
	private readonly search$ = new Subject<string>();

	readonly anio = signal(aniosAlumnos(new Date())[0]);
	readonly periodo = signal<FichaPeriodo>('REGULAR');
	readonly estado = signal<FichaAlumnoEstado | null>(null);
	readonly sedeId = signal<number | null>(null);
	readonly gradoId = signal<number | null>(null);
	readonly buscar = signal('');
	readonly page = signal(1);
	readonly pageSize = signal(DEFAULT_PAGE_SIZE);

	readonly data = signal<FichaAlumnosLista | null>(null);
	readonly loading = signal(false);
	readonly error = signal(false);

	readonly sedes = signal<SedeFicha[]>([]);
	readonly grados = signal<OpcionGradoFiltro[]>([]);

	/** Alumno con «Abrir ficha» en curso: su botón no admite un segundo clic y los demás esperan. */
	readonly abriendoEn = signal<number | null>(null);
	readonly mensajeAccion = signal<string | null>(null);

	readonly filas = computed(() => this.data()?.data ?? []);
	readonly total = computed(() => this.data()?.total ?? 0);
	readonly first = computed(() => (this.page() - 1) * this.pageSize());
	readonly hasFilters = computed(
		() => this.buscar().trim() !== '' || this.estado() !== null || this.sedeId() !== null || this.gradoId() !== null,
	);

	constructor() {
		this.request$
			.pipe(
				tap(() => {
					this.loading.set(true);
					this.error.set(false);
				}),
				switchMap(() =>
					this.api
						.alumnos({
							anio: this.anio(),
							periodo: this.periodo(),
							estado: this.estado(),
							sedeId: this.sedeId(),
							gradoId: this.gradoId(),
							buscar: this.buscar(),
							page: this.page(),
							pageSize: this.pageSize(),
						})
						.pipe(
							map((data): ListaResult => ({ ok: true, data })),
							catchError((err: unknown) => {
								logger.error('[FichasAlumnosFacade] Error al cargar la lista de alumnos', (err as ErrorHttpAbrir).status);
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

	// #region Opciones de filtro
	/** Sedes y grados son opcionales: si no cargan, la lista se usa igual sin esos filtros. */
	cargarOpciones(): void {
		this.api
			.sedes()
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({ next: (lista) => this.sedes.set(lista), error: () => this.sedes.set([]) });
		this.gradosService
			.getGrados()
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (lista) => this.grados.set(lista.map((g) => ({ id: g.id, nombre: g.nombre }))),
				error: () => this.grados.set([]),
			});
	}
	// #endregion

	// #region Filtros
	onSearchInput(text: string): void {
		this.search$.next(text.trim());
	}

	setAnio(anio: number): void {
		this.anio.set(anio);
		this.reloadFromFirstPage();
	}

	setPeriodo(periodo: FichaPeriodo): void {
		this.periodo.set(periodo);
		this.reloadFromFirstPage();
	}

	setEstado(estado: FichaAlumnoEstado | null): void {
		this.estado.set(estado);
		this.reloadFromFirstPage();
	}

	setSede(sedeId: number | null): void {
		this.sedeId.set(sedeId);
		this.reloadFromFirstPage();
	}

	setGrado(gradoId: number | null): void {
		this.gradoId.set(gradoId);
		this.reloadFromFirstPage();
	}

	/** «Quitar filtros» conserva el año y el periodo: sin ellos la lista no tiene sentido. */
	limpiarFiltros(): void {
		this.buscar.set('');
		this.estado.set(null);
		this.sedeId.set(null);
		this.gradoId.set(null);
		this.reloadFromFirstPage();
	}

	setPage(page: number, pageSize: number): void {
		this.page.set(page);
		this.pageSize.set(pageSize);
		this.reload();
	}

	reload(): void {
		this.request$.next();
	}
	// #endregion

	/**
	 * Abre la ficha del alumno del año y periodo elegidos. Devuelve el id de la ficha para navegar, o `null` si no se
	 * pudo (el motivo queda en `mensajeAccion`). Si ya existe, el servidor la devuelve sin cambiarla.
	 */
	async abrir(estudianteId: number): Promise<number | null> {
		if (this.abriendoEn() !== null) return null;
		this.abriendoEn.set(estudianteId);
		this.mensajeAccion.set(null);
		try {
			const ficha = await firstValueFrom(this.api.abrirDeAlumno(estudianteId, this.anio(), this.periodo()));
			return ficha.id;
		} catch (err) {
			logger.error('[FichasAlumnosFacade] Error al abrir la ficha del alumno', (err as ErrorHttpAbrir).status);
			this.mensajeAccion.set(mensajeDeErrorAbrir(err as ErrorHttpAbrir));
			this.reload();
			return null;
		} finally {
			this.abriendoEn.set(null);
		}
	}

	private reloadFromFirstPage(): void {
		this.page.set(1);
		this.reload();
	}
}
