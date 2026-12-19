// #region Imports
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter, fromEvent, interval, map, merge, tap } from 'rxjs';

import type {
	AsistenciaDetalle,
	CalificacionPendienteDto,
	EstadisticasAsistenciaDia,
	SalonProfesor,
} from '@data/models';
import { UserProfileService } from '@core/services/user';
import { ProfesorApiService, ProfesorCursosApiService } from '@features/intranet/pages/profesor/services';
import type { HorarioProfesorDto } from '@features/intranet/pages/profesor/models';
import { AsistenciaProfesorApiService, AttendanceService } from '@intranet-shared/services';
import { esGradoAsistenciaDiaria } from '@shared/constants';

import { Bloque } from '../helpers/bloque';
import type { EstadoBloque } from '../helpers/bloque';
import {
	claseDestacada,
	clasesDeHoy,
	faltaMomentoDelServidor,
	marcacionPropia,
	MAX_PENDIENTES,
	pendientesVista,
} from './profesor-inicio.logic';
// #endregion

const REFRESCO_CLASES_MS = 60_000;

// #region Types
/** Un salón del que el profesor es tutor, con el estado de carga propio de su asistencia de hoy. */
export interface SalonTutor {
	readonly salon: SalonProfesor;
	/** INV-C11: grado sin asistencia biométrica; no se pide ni se muestra ninguna cifra. */
	readonly fueraDeAlcance: boolean;
	readonly asistencia: Bloque<EstadisticasAsistenciaDia>;
}
// #endregion

// #region Implementation
@Injectable()
export class ProfesorInicioFacade {
	private readonly profesorApi = inject(ProfesorApiService);
	private readonly cursosApi = inject(ProfesorCursosApiService);
	private readonly asistenciaApi = inject(AsistenciaProfesorApiService);
	private readonly attendance = inject(AttendanceService);
	private readonly userProfile = inject(UserProfileService);
	private readonly destroyRef = inject(DestroyRef);

	private readonly _hoy = signal(new Date());
	readonly hoy = this._hoy.asReadonly();

	readonly horarios = new Bloque<HorarioProfesorDto[]>(
		'ProfesorInicio:clases',
		() => this.profesorApi.getHorarios(this.userProfile.entityId() ?? 0),
		this.destroyRef,
	);
	readonly marcacion = new Bloque<AsistenciaDetalle | null>(
		'ProfesorInicio:marcacion',
		() => this.asistenciaApi.obtenerMiAsistenciaDia(this._hoy()).pipe(map((r) => r.asistencias?.[0] ?? null)),
		this.destroyRef,
	);
	readonly pendientesBloque = new Bloque<CalificacionPendienteDto[]>(
		'ProfesorInicio:pendientes',
		() => this.cursosApi.getCalificacionesPendientes(),
		this.destroyRef,
	);

	private readonly _tutores = signal<SalonTutor[]>([]);
	/** Todos los salones tutor, cada uno con su propia carga. Vacío = no es tutor: el bloque no se muestra. */
	readonly tutores = this._tutores.asReadonly();
	readonly salones = new Bloque<SalonProfesor[]>(
		'ProfesorInicio:salones',
		() =>
			this.attendance.getSalonesProfesor().pipe(
				map((salones) => salones.filter((s) => s.esTutor)),
				tap((tutores) => this.cargarTutores(tutores)),
			),
		this.destroyRef,
	);

	// #region Computed
	/** Sin el momento que dice el servidor no se puede afirmar «sin clases»: se trata como error. */
	readonly estadoClases = computed<EstadoBloque>(() => {
		const data = this.horarios.data();
		return data && faltaMomentoDelServidor(data) ? 'error' : this.horarios.estado();
	});
	readonly clases = computed(() => clasesDeHoy(this.horarios.data() ?? []));
	/** Año escolar que dice el servidor en los horarios; `null` mientras no llegue. */
	readonly anioEscolar = computed(() => this.horarios.data()?.find((h) => !!h.anio)?.anio ?? null);
	readonly destacada = computed(() => claseDestacada(this.clases()));

	readonly miMarcacion = computed(() => marcacionPropia(this.marcacion.data() ?? null));

	readonly pendientes = computed(() => pendientesVista(this.pendientesBloque.data() ?? []));
	readonly pendientesVisibles = computed(() => this.pendientes().slice(0, MAX_PENDIENTES));
	readonly pendientesOcultas = computed(() => Math.max(0, this.pendientes().length - MAX_PENDIENTES));
	// #endregion

	// #region Commands
	iniciar(): void {
		this.horarios.cargar();
		this.marcacion.cargar();
		this.pendientesBloque.cargar();
		this.salones.cargar();
		this.refrescarClasesEnSegundoPlano();
	}
	// #endregion

	private cargarTutores(tutores: SalonProfesor[]): void {
		const items = tutores.map<SalonTutor>((salon) => {
			const fueraDeAlcance = !esGradoAsistenciaDiaria(salon.graOrden);
			const asistencia = new Bloque<EstadisticasAsistenciaDia>(
				`ProfesorInicio:salon:${salon.salonId}`,
				() =>
					this.attendance
						.getAsistenciaDia(salon.grado, salon.seccion, this._hoy())
						.pipe(map((r) => r.estadisticas)),
				this.destroyRef,
			);
			if (!fueraDeAlcance) asistencia.cargar();
			return { salon, fueraDeAlcance, asistencia };
		});
		this._tutores.set(items);
	}

	/** La clase que empieza o termina cambia sin recargar la página: el servidor decide el momento. */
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
