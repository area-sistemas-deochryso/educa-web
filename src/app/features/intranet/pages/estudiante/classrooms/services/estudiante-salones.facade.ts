import { Injectable, inject, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin } from 'rxjs';
import { environment } from '@config';
import { StudentClassroomsStore } from './estudiante-salones.store';
import { EstudianteApiService } from '../../services/estudiante-api.service';
import { createLoader, facadeErrorHandler, logger } from '@core/helpers';
import { ErrorHandlerService, WalFacadeHelper } from '@core/services';
import { JustificarInasistenciaContext } from '../../models';

@Injectable({ providedIn: 'root' })
export class StudentClassroomsFacade {
	// #region Dependencias
	private readonly store = inject(StudentClassroomsStore);
	private readonly api = inject(EstudianteApiService);
	private readonly destroyRef = inject(DestroyRef);
	private readonly errorHandler = inject(ErrorHandlerService);
	private readonly wal = inject(WalFacadeHelper);
	private readonly errHandler = facadeErrorHandler({ tag: 'StudentClassroomsFacade', errorHandler: this.errorHandler });
	private readonly dataLoader = createLoader({
		tag: 'StudentClassroomsFacade',
		destroyRef: this.destroyRef,
		errHandler: this.errHandler,
		setLoading: (loading) => this.store.setLoading(loading),
	});
	private readonly notasLoader = createLoader({
		tag: 'StudentClassroomsFacade',
		destroyRef: this.destroyRef,
		errHandler: this.errHandler,
		setLoading: (loading) => this.store.setNotasLoading(loading),
	});
	private readonly asistenciaLoader = createLoader({
		tag: 'StudentClassroomsFacade',
		destroyRef: this.destroyRef,
		errHandler: this.errHandler,
		setLoading: (loading) => this.store.setAsistenciaLoading(loading),
	});
	private readonly gruposLoader = createLoader({
		tag: 'StudentClassroomsFacade',
		destroyRef: this.destroyRef,
		errHandler: this.errHandler,
		setLoading: (loading) => this.store.setGruposLoading(loading),
	});
	private readonly justificacionUrl = `${environment.apiUrl}/api/justificacion-asistencia`;
	// #endregion

	// #region Estado expuesto
	readonly vm = this.store.vm;
	// #endregion

	// #region Carga de datos
	loadData(): void {
		this.store.setError(null);

		this.dataLoader.run(
			forkJoin({
				horarios: this.api.getMisHorarios(),
				notas: this.api.getMisNotas(),
				solicitudes: this.api.getMisSolicitudes(),
			}),
			{
				action: 'cargar datos de salones',
				onData: ({ horarios, notas, solicitudes }) => {
					this.store.setHorarios(horarios);
					this.store.setNotasData(notas);
					this.store.setSolicitudes(solicitudes);
				},
				onError: () => this.store.setError('No se pudieron cargar los salones'),
				notify: false,
			},
		);
	}
	/** Refresh notas data (bypasses any cache). */
	refreshNotas(): void {
		this.notasLoader.run(this.api.getMisNotas(), {
			action: 'refrescar notas',
			onData: (notas) => this.store.setNotasData(notas),
			notify: false,
		});
	}
	// #endregion

	// #region Periodo
	setEsVerano(esVerano: boolean): void {
		this.store.setEsVerano(esVerano);
	}
	// #endregion

	// #region Comandos de UI
	openDialog(salonId: number): void {
		this.store.openDialog(salonId);
	}

	closeDialog(): void {
		this.store.closeDialog();
	}
	// #endregion

	// #region Asistencia
	/** Pide la asistencia de cada curso del salón: cada pedido tiene su propio cargando/error/reintento. */
	loadAsistenciaResumenes(horarioIds: readonly number[]): void {
		for (const horarioId of horarioIds) this.loadAsistenciaResumen(horarioId);
	}

	loadAsistenciaResumen(horarioId: number): void {
		const actual = this.store.asistenciaResumenes()[horarioId];
		if (actual?.status === 'loading' || actual?.status === 'ok') return;
		this.store.setAsistenciaResumen(horarioId, { status: 'loading', data: null });

		this.api
			.getMiAsistencia(horarioId)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (data) => this.store.setAsistenciaResumen(horarioId, { status: 'ok', data }),
				error: () => this.store.setAsistenciaResumen(horarioId, { status: 'error', data: null }),
			});
	}

	loadAsistencia(horarioId: number): void {
		const resumen = this.store.asistenciaResumenes()[horarioId];
		if (resumen?.status === 'ok') {
			// Ya está en el resumen del curso: no se repite el pedido.
			this.store.setAsistenciaCursoId(horarioId);
			this.store.setAsistenciaError(null);
			this.store.setAsistenciaData(resumen.data);
			return;
		}
		if (this.store.asistenciaLoading()) return;
		this.store.setAsistenciaCursoId(horarioId);
		this.store.setAsistenciaError(null);

		this.asistenciaLoader.run(this.api.getMiAsistencia(horarioId), {
			action: 'cargar asistencia',
			onData: (data) => this.store.setAsistenciaData(data),
			onError: () => this.store.setAsistenciaError('No se pudo cargar tu asistencia.'),
			notify: false,
		});
	}
	// #endregion

	// #region Solicitudes de justificación
	openJustificarDialog(context: JustificarInasistenciaContext): void {
		this.store.openJustificarDialog(context);
	}

	closeJustificarDialog(): void {
		this.store.closeJustificarDialog();
	}

	crearSolicitudJustificacion(formData: FormData): void {
		this.store.setSolicitudSaving(true);

		// server-confirmed (no WAL/optimistic queue): la solicitud requiere
		// confirmación real del backend antes de cerrar el dialog — no tiene
		// sentido reflejar éxito optimista para un adjunto que aún no se subió.
		this.wal.execute({
			operation: 'CREATE',
			resourceType: 'justificacionAsistencia',
			endpoint: this.justificacionUrl,
			method: 'POST',
			payload: formData,
			consistencyLevel: 'server-confirmed',
			http$: () => this.api.crearSolicitudJustificacion(formData),
			onCommit: (solicitud) => {
				this.store.addSolicitud(solicitud);
				this.store.setSolicitudSaving(false);
				this.store.closeJustificarDialog();
			},
			onError: (err) => {
				logger.error('Error al crear solicitud de justificación', err);
				this.store.setSolicitudSaving(false);
			},
		});
	}
	// #endregion

	// #region Grupos
	loadGrupos(horarioId: number): void {
		if (this.store.gruposLoading()) return;
		this.store.setGruposCursoId(horarioId);
		this.store.setGruposError(false);

		this.gruposLoader.run(this.api.getGruposHorario(horarioId), {
			action: 'cargar grupos',
			onData: (data) => this.store.setGruposData(data),
			onError: () => {
				this.store.setGruposData(null);
				this.store.setGruposError(true);
			},
			notify: false,
		});
	}
	// #endregion
}
