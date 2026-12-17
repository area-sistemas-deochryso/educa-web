// #region Imports
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter, fromEvent, interval, merge } from 'rxjs';
import type { Observable } from 'rxjs';

import { logger, withRetry } from '@core/helpers';
import type { AnuncioDto, ResumenAsistencia } from '@data/models';
import { AttendanceService, TareasPendientesService } from '@intranet-shared/services';
import { SalonMensajeriaApiService } from '@features/intranet/pages/cross-role/mensajeria/services/mensajeria-api.service';
import type {
	EstudianteMisNotasDto,
	HorarioProfesorDto,
} from '@features/intranet/pages/estudiante/models/estudiante.models';
import { EstudianteApiService } from '@features/intranet/pages/estudiante/services/estudiante-api.service';

import { asistenciaDeHoy, clasesDeHoy, faltaMomentoDelServidor, porEntregar, ultimaCalificacion } from './estudiante-inicio.mapper';
// #endregion

// #region Block
export type EstadoBloque = 'loading' | 'ready' | 'error';

/** Estado propio de cada bloque del Inicio: que uno falle no oculta ni vacía a los demás. */
export class Bloque<T> {
	private readonly _estado = signal<EstadoBloque>('loading');
	private readonly _data = signal<T | null>(null);
	readonly estado = this._estado.asReadonly();
	readonly data = this._data.asReadonly();

	constructor(
		private readonly tag: string,
		private readonly source: () => Observable<T>,
		private readonly destroyRef: DestroyRef,
	) {}

	/** `silencioso`: refresco en segundo plano; no muestra carga y, si falla, conserva lo que ya había. */
	cargar(silencioso = false): void {
		if (!silencioso) this._estado.set('loading');
		this.source()
			.pipe(withRetry({ tag: this.tag }), takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (data) => {
					this._data.set(data);
					this._estado.set('ready');
				},
				error: (err: { status?: number }) => {
					logger.warn(`${this.tag}: no se pudo cargar`, err?.status);
					if (!silencioso) this._estado.set('error');
				},
			});
	}
}
// #endregion

const REFRESCO_CLASES_MS = 60_000;

// #region Implementation
@Injectable()
export class EstudianteInicioFacade {
	private readonly estudianteApi = inject(EstudianteApiService);
	private readonly mensajeriaApi = inject(SalonMensajeriaApiService);
	private readonly asistenciaService = inject(AttendanceService);
	private readonly tareasService = inject(TareasPendientesService);
	private readonly destroyRef = inject(DestroyRef);

	private readonly _hoy = signal(new Date());
	readonly hoy = this._hoy.asReadonly();

	readonly horarios = new Bloque<HorarioProfesorDto[]>(
		'EstudianteInicio:clases',
		() => this.estudianteApi.getMisHorariosActuales(),
		this.destroyRef,
	);
	readonly notas = new Bloque<EstudianteMisNotasDto[]>(
		'EstudianteInicio:notas',
		() => this.estudianteApi.getMisNotas(),
		this.destroyRef,
	);
	readonly asistencia = new Bloque<ResumenAsistencia | null>(
		'EstudianteInicio:asistencia',
		() => this.asistenciaService.getMisAsistencias(this._hoy().getMonth() + 1, this._hoy().getFullYear()),
		this.destroyRef,
	);
	readonly anuncios = new Bloque<AnuncioDto[]>(
		'EstudianteInicio:anuncios',
		() => this.mensajeriaApi.getAnuncios(3),
		this.destroyRef,
	);

	// #region Computed
	readonly estadoClases = computed(() => {
		const data = this.horarios.data();
		return data && faltaMomentoDelServidor(data) ? 'error' : this.horarios.estado();
	});
	readonly clases = computed(() => clasesDeHoy(this.horarios.data() ?? []));
	readonly salon = computed(() => this.horarios.data()?.[0]?.salonDescripcion ?? null);

	readonly estadoTareas = computed<EstadoBloque>(() => {
		if (!this.tareasService.loaded()) return 'loading';
		return this.tareasService.failed() ? 'error' : 'ready';
	});
	readonly tareas = computed(() => porEntregar(this.tareasService.tareas(), this._hoy()));
	readonly vencidas = computed(() => this.tareas().filter((t) => t.vencida).length);

	readonly ultimaNota = computed(() => ultimaCalificacion(this.notas.data() ?? []));

	readonly asistenciaHoy = computed(() => {
		const data = this.asistencia.data();
		return data ? asistenciaDeHoy(data, this._hoy()) : null;
	});
	readonly estadoAsistencia = computed<EstadoBloque>(() => {
		const estado = this.asistencia.estado();
		return estado === 'ready' && !this.asistenciaHoy() ? 'error' : estado;
	});
	// #endregion

	// #region Commands
	iniciar(): void {
		this.horarios.cargar();
		this.notas.cargar();
		this.asistencia.cargar();
		this.anuncios.cargar();
		this.cargarTareas();
		this.refrescarClasesEnSegundoPlano();
	}

	cargarTareas(): void {
		this.tareasService.refresh();
	}
	// #endregion

	/** La clase que empieza y la sala que se abre aparecen sin recargar la página. */
	private refrescarClasesEnSegundoPlano(): void {
		merge(interval(REFRESCO_CLASES_MS), fromEvent(document, 'visibilitychange'))
			.pipe(
				filter(() => document.visibilityState === 'visible'),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe(() => this.horarios.cargar(true));
	}
}
// #endregion
