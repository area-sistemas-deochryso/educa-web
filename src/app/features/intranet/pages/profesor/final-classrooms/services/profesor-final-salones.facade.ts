import { Injectable, inject, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, of } from 'rxjs';
import { switchMap } from 'rxjs/operators';

import { createLoader, facadeErrorHandler, logger, resolveErrorMessage, withRetry, type Loader } from '@core/helpers';
import { ErrorHandlerService, WalFacadeHelper, WalCrossTabRefetchService } from '@core/services';
import { environment } from '@config';

import { ProfesorCursosApiService } from '../../services/profesor-cursos-api.service';
import { TeacherFinalClassroomsApiService } from './profesor-final-salones-api.service';
import { TeacherFinalClassroomsStore } from './profesor-final-salones.store';
import { NivelEducativo, AprobarEstudianteDto, AprobacionMasivaDto } from '../models';

@Injectable({ providedIn: 'root' })
export class TeacherFinalClassroomsFacade {
	// #region Dependencias
	private api = inject(TeacherFinalClassroomsApiService);
	private cursosApi = inject(ProfesorCursosApiService);
	private store = inject(TeacherFinalClassroomsStore);
	private errorHandler = inject(ErrorHandlerService);
	private destroyRef = inject(DestroyRef);
	private wal = inject(WalFacadeHelper);
	private crossTabRefetch = inject(WalCrossTabRefetchService);
	private readonly apiUrl = `${environment.apiUrl}/api/AprobacionEstudiante`;
	private readonly errHandler = facadeErrorHandler({
		tag: 'TeacherFinalClassroomsFacade',
		errorHandler: this.errorHandler,
	});
	private readonly allLoader = this.loaderFor((v) => this.store.setLoading(v));
	private readonly refreshLoader = this.loaderFor((v) => this.store.setLoading(v));
	private readonly horariosLoader = this.loaderFor((v) => this.store.setHorariosLoading(v));
	private readonly asistenciaLoader = this.loaderFor((v) => this.store.setAsistenciaLoading(v));
	private readonly notasLoader = this.loaderFor((v) => this.store.setNotasLoading(v));
	// #endregion

	// #region Estado expuesto
	readonly vm = this.store.vm;
	// #endregion

	constructor() {
		this.crossTabRefetch.subscribe({
			resourceType: 'aprobacionEstudiante',
			refetchItems: () => this.loadAll(),
			destroyRef: this.destroyRef,
		});
	}

	// #region Comandos de carga

	/** Carga inicial: salones del profesor + periodos + configuraciones */
	loadAll(): void {
		this.store.setTableReady(false);
		this.store.setStatsReady(false);
		this.store.setError(null);

		const anio = this.store.filtroAnio();
		const fallback = 'No se pudieron cargar los datos';

		const source$ = forkJoin({
			salones: this.api.getSalonesProfesor(anio),
			periodos: this.api.getPeriodosPorAnio(anio),
			configuraciones: this.api.getConfiguracionesPorAnio(anio),
		}).pipe(withRetry({ tag: 'TeacherFinalClassroomsFacade:loadAll' }));

		this.allLoader.run(source$, {
			action: 'cargar salones del profesor',
			toast: { summary: 'Error', detail: fallback },
			onData: ({ salones, periodos, configuraciones }) => {
				this.store.setSalones(salones);
				this.store.setPeriodos(periodos);
				this.store.setConfiguraciones(configuraciones);
				this.store.setStatsReady(true);
				this.store.setTableReady(true);

				// Auto-seleccionar el primer nivel disponible
				const niveles = this.store.nivelesDisponibles;
				if (niveles().length > 0 && !niveles().includes(this.store.selectedNivel())) {
					this.store.setSelectedNivel(niveles()[0]);
				}
			},
			onError: (err) => this.store.setError(resolveErrorMessage(err, fallback)),
		});
	}

	/** Recarga solo salones (después de operaciones) */
	refreshSalones(): void {
		const anio = this.store.filtroAnio();
		const source$ = this.api
			.getSalonesProfesor(anio)
			.pipe(withRetry({ tag: 'TeacherFinalClassroomsFacade:refreshSalones' }));

		this.refreshLoader.run(source$, {
			action: 'refrescar salones',
			notify: false,
			onData: (salones) => this.store.setSalones(salones),
		});
	}
	// #endregion

	// #region Comandos de aprobación

	loadAprobaciones(salonId: number): void {
		this.store.setAprobacionesLoading(true);
		const periodoId = this.store.periodoActual()?.id;

		this.api
			.getEstudiantesPorSalon(salonId, periodoId ?? undefined)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (estudiantes) => {
					this.store.setAprobaciones(estudiantes);
					this.store.setAprobacionesLoading(false);
				},
				error: (err) => {
					logger.error('Error al cargar estudiantes del salón:', err);
					this.store.setAprobacionesLoading(false);
				},
			});
	}

	aprobarEstudiante(dto: AprobarEstudianteDto): void {
		this.wal.execute<boolean>({
			operation: 'UPDATE',
			resourceType: 'aprobacionEstudiante',
			resourceId: dto.estudianteId,
			endpoint: this.apiUrl,
			method: 'POST',
			payload: dto,
			consistencyLevel: 'server-confirmed',
			http$: () => this.api.aprobarEstudiante(dto),
			optimistic: {
				apply: () => {},
				rollback: () => {},
			},
			onCommit: (ok) => {
				if (ok) {
					this.store.updateAprobacion(dto.estudianteId, {
						estado: dto.estado,
						esVacacional: dto.esVacacional,
						promedioFinal: dto.promedioFinal,
						observacion: dto.observacion,
					});
					this.refreshSalones();
				} else {
					this.errorHandler.showError('Error', 'No se pudo aprobar/desaprobar al estudiante');
				}
			},
			onError: () => {
				this.errorHandler.showError('Error', 'No se pudo aprobar/desaprobar al estudiante');
			},
		});
	}

	aprobarMasivo(dto: AprobacionMasivaDto): void {
		this.store.setAprobacionesLoading(true);

		this.wal.execute({
			operation: 'CREATE',
			resourceType: 'aprobacionEstudiante',
			endpoint: `${this.apiUrl}/masivo`,
			method: 'POST',
			payload: dto,
			consistencyLevel: 'server-confirmed',
			http$: () => this.api.aprobarMasivo(dto),
			optimistic: {
				apply: () => {},
				rollback: () => {},
			},
			onCommit: (resultado) => {
				if (resultado) {
					const detail = resultado.failed > 0
						? `${resultado.succeeded} exitosos, ${resultado.failed} fallidos de ${resultado.total}`
						: `${resultado.succeeded} de ${resultado.total} procesados correctamente`;
					this.errorHandler.showSuccess('Aprobación masiva completada', detail, 5000);
					const salonId = this.store.selectedSalonId();
					if (salonId) this.loadAprobaciones(salonId);
					this.refreshSalones();
				} else {
					this.errorHandler.showError('Error', 'No se pudo completar la aprobación masiva');
				}
				this.store.setAprobacionesLoading(false);
			},
			onError: () => {
				this.errorHandler.showError('Error', 'No se pudo completar la aprobación masiva');
				this.store.setAprobacionesLoading(false);
			},
		});
	}
	// #endregion

	// #region Comandos de salon detail

	loadHorariosSalon(salonId: number): void {
		this.horariosLoader.run(this.api.getHorariosPorSalon(salonId), {
			action: 'cargar horarios del salón',
			notify: false,
			onData: (horarios) => this.store.setSalonHorarios(horarios),
		});
	}

	loadAsistenciaSalon(grado: string, seccion: string, mes: number, anio: number): void {
		this.asistenciaLoader.run(this.api.getAsistenciaMensual(grado, seccion, mes, anio), {
			action: 'cargar asistencia del salón',
			notify: false,
			onData: (asistencia) => this.store.setSalonAsistencia(asistencia),
		});
	}

	loadNotasSalon(salonId: number, cursoId: number): void {
		this.notasLoader.run(this.api.getNotasSalon(salonId, cursoId), {
			action: 'cargar notas del salón',
			notify: false,
			onData: (notas) => this.store.setSalonNotas(notas),
		});
	}

	/**
	 * Rendimiento por estudiante (brief 494/493, P91 F3).
	 * `HorarioResponseDto.cursoId` es el `CUR_CodID` (materia), NO el `cursoContenidoId`
	 * que espera el endpoint (bug encontrado en verificación post-deploy, brief P91-F3-fix) —
	 * se resuelve horarioId → contenido.id (mismo patrón que `GruposFacade.loadGruposForHorario`).
	 */
	loadRendimientoEstudiantes(horarioId: number): void {
		this.store.setRendimientoLoading(true);
		this.store.setRendimientoError(null);

		this.cursosApi
			.getContenido(horarioId)
			.pipe(
				switchMap((contenido) => {
					if (!contenido) return of(null);
					return this.api.getRendimientoEstudiantes(contenido.id);
				}),
				takeUntilDestroyed(this.destroyRef),
			)
			.subscribe({
				next: (rendimiento) => {
					this.store.setSalonRendimiento(rendimiento);
					if (!rendimiento) {
						this.store.setRendimientoError('Este curso todavía no tiene contenido registrado');
					}
					this.store.setRendimientoLoading(false);
				},
				error: (err) => {
					logger.error('Error al cargar rendimiento por estudiante:', err);
					this.store.setRendimientoError('No se pudo cargar el rendimiento de los estudiantes');
					this.store.setRendimientoLoading(false);
				},
			});
	}
	// #endregion

	// #region Comandos de UI

	setNivel(nivel: NivelEducativo): void {
		this.store.setSelectedNivel(nivel);
	}

	setAnio(anio: number): void {
		this.store.setFiltroAnio(anio);
		this.loadAll();
	}

	openSalonDialog(salonId: number): void {
		this.store.openSalonDialog(salonId);
		this.loadAprobaciones(salonId);
		this.loadHorariosSalon(salonId);
	}

	closeSalonDialog(): void {
		this.store.closeSalonDialog();
	}

	openConfirmDialog(): void {
		this.store.openConfirmDialog();
	}

	closeConfirmDialog(): void {
		this.store.closeConfirmDialog();
	}
	// #endregion

	// #region Helpers privados
	private loaderFor(setLoading: (loading: boolean) => void): Loader {
		return createLoader({
			tag: 'TeacherFinalClassroomsFacade',
			destroyRef: this.destroyRef,
			errHandler: this.errHandler,
			setLoading,
		});
	}
	// #endregion
}
