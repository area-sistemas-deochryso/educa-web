import { Injectable, inject, DestroyRef } from '@angular/core';
import { createLoader, withRetry, facadeErrorHandler } from '@core/helpers';
import { ActivityTrackerService } from '@core/services/error';
import { ErrorHandlerService, WalFacadeHelper, WalCrossTabRefetchService } from '@core/services';
import { environment } from '@config';
import { UI_SUMMARIES, UI_ASISTENCIA_SUCCESS_MESSAGES } from '@shared/constants';
import { ProfesorApiService } from '../../services/profesor-api.service';
import { CursoContenidoStore } from './curso-contenido.store';
import { isOffScheduleDate, toDateOnly } from './attendance-schedule.helpers';
import { AttendanceCourseStore } from './attendance-course.store';
import { EstadoAsistenciaCurso, RegistrarAsistenciaCursoDto } from '../../models';

/** Más que el default (3s): el profesor debe alcanzar a leer que el guardado se confirmó. */
const SAVE_SUCCESS_TOAST_LIFE_MS = 6000;

@Injectable({ providedIn: 'root' })
export class AttendanceCourseFacade {
	// #region Dependencias
	private readonly api = inject(ProfesorApiService);
	private readonly store = inject(AttendanceCourseStore);
	private readonly contenidoStore = inject(CursoContenidoStore);
	private readonly errorHandler = inject(ErrorHandlerService);
	private readonly destroyRef = inject(DestroyRef);
	private readonly wal = inject(WalFacadeHelper);
	private readonly crossTabRefetch = inject(WalCrossTabRefetchService);
	private readonly activityTracker = inject(ActivityTrackerService);
	private readonly errHandler = facadeErrorHandler({
		tag: 'AttendanceCourseFacade',
		errorHandler: this.errorHandler,
	});
	private readonly apiUrl = `${environment.apiUrl}/api/AsistenciaCurso`;
	// #endregion

	// #region Cargas en vuelo
	/** Una sola carga viva por tipo: la respuesta tardía de otra franja no debe pisar a la actual. */
	private readonly registroLoader = createLoader({
		tag: 'AttendanceCourseFacade',
		destroyRef: this.destroyRef,
		errHandler: this.errHandler,
		setLoading: (loading) => this.store.setRegistroLoading(loading),
	});
	private readonly resumenLoader = createLoader({
		tag: 'AttendanceCourseFacade',
		destroyRef: this.destroyRef,
		errHandler: this.errHandler,
		setLoading: (loading) => this.store.setResumenLoading(loading),
	});
	// #endregion

	// #region Estado expuesto
	readonly vm = this.store.vm;
	// #endregion

	constructor() {
		this.crossTabRefetch.subscribe({
			resourceType: 'asistenciaCurso',
			refetchItems: () => {
				// La lista cargada sabe de qué franja es; el contenido puede no existir (hub) o ser de otra.
				const data = this.store.registroData();
				if (data) this.loadRegistro(data.fecha, data.horarioId);
			},
			destroyRef: this.destroyRef,
		});
	}

	// #region Helpers privados
	private getHorarioId(): number | null {
		return this.contenidoStore.contenido()?.horarioId ?? null;
	}
	// #endregion

	// #region Comandos de carga
	loadRegistro(fecha: string, overrideHorarioId?: number): void {
		const horarioId = overrideHorarioId ?? this.getHorarioId();
		if (!horarioId) return;

		this.registroLoader.run(
			this.api.getAsistenciaCursoFecha(horarioId, fecha).pipe(withRetry({ tag: 'AsistenciaCursoFacade:loadRegistro' })),
			{
				action: 'cargar asistencia',
				onData: (data) => this.store.setRegistroData({ ...data, fecha: toDateOnly(data.fecha) }),
			},
		);
	}

	loadResumen(fechaInicio: string, fechaFin: string, overrideHorarioId?: number): void {
		const horarioId = overrideHorarioId ?? this.getHorarioId();
		if (!horarioId) return;

		this.store.setResumenError(null);

		this.resumenLoader.run(
			this.api
				.getAsistenciaCursoResumen(horarioId, fechaInicio, fechaFin)
				.pipe(withRetry({ tag: 'AsistenciaCursoFacade:loadResumen' })),
			{
				action: 'cargar resumen de asistencia',
				onData: (data) => this.store.setResumen(data),
				onError: () => this.store.setResumenError('No se pudo cargar el resumen de asistencia.'),
			},
		);
	}
	// #endregion

	// #region Comandos de registro

	/**
	 * Resuelve `true` solo cuando el servidor confirmó el guardado; `false` si falló o no había nada que enviar.
	 * Quien no necesita esperar el resultado puede ignorar la promesa.
	 */
	registrar(overrideHorarioId?: number): Promise<boolean> {
		const horarioId = overrideHorarioId ?? this.getHorarioId();
		const data = this.store.registroData();
		// Nunca mandar la lista de otra franja a este horario (p. ej. cambio de franja con carga en vuelo).
		if (!horarioId || !data || data.horarioId !== horarioId) return Promise.resolve(false);

		this.activityTracker.track('USER_ACTION', `Registrar asistencia: ${data.estudiantes.length} estudiantes`, { action: 'form_submit' });

		const dto: RegistrarAsistenciaCursoDto = {
			fecha: data.fecha,
			// Filas 'J' (justificadas por una solicitud aprobada) se excluyen: no son un estado
			// editable por el profesor y el backend solo acepta P/T/F en este endpoint — incluirlas
			// tumba el lote completo con 400 (Plan 101, hallazgo en verificación de F4).
			asistencias: data.estudiantes
				.filter((e) => e.estado !== 'J')
				.map((e) => ({
					estudianteId: e.estudianteId,
					estado: e.estado,
					justificacion: e.estado !== 'P' ? e.justificacion : null,
				})),
			// El re-guardado de una recuperación debe reenviar flag y motivo: sin ellos el BE rechaza la fecha (INV-AC09).
			...(data.esRecuperacion && data.motivoRecuperacion ? { esRecuperacion: true, motivo: data.motivoRecuperacion } : {}),
		};

		this.store.setRegistroSaving(true);

		return new Promise<boolean>((resolve) => {
			// server-confirmed (no WAL/optimistic queue): un 400 de validación de fecha/horario
			// debe mostrar toast inmediato, igual que Calificaciones — no encolarse silenciosamente
			// en "Operaciones pendientes". Ver brief 418 F2.
			this.wal.execute({
				operation: 'CREATE',
				resourceType: 'asistenciaCurso',
				endpoint: `${this.apiUrl}/horario/${horarioId}/registrar`,
				method: 'POST',
				payload: dto,
				consistencyLevel: 'server-confirmed',
				http$: () => this.api.registrarAsistenciaCurso(horarioId, dto),
				onCommit: () => {
					this.store.setRegistroSaving(false);
					this.store.markRegistroSaved();
					this.errorHandler.showSuccess(UI_SUMMARIES.success, UI_ASISTENCIA_SUCCESS_MESSAGES.registered, SAVE_SUCCESS_TOAST_LIFE_MS);
					resolve(true);
				},
				onError: (err) => {
					this.errHandler.handle(err, 'registrar asistencia');
					this.store.setRegistroSaving(false);
					resolve(false);
				},
				optimistic: {
					apply: () => {},
					rollback: () => {},
				},
			});
		});
	}

	/**
	 * `true` si la lista cargada puede guardarse sin pasar por el panel. La fecha atípica (fuera del día de
	 * horario) exige declararla recuperación con motivo en el panel; si la lista ya la trae declarada (cargada
	 * del servidor o confirmada) se puede guardar desde fuera, de lo contrario no se ofrece guardar.
	 */
	canSaveOutsidePanel(diaSemanaEsperado: number | null): boolean {
		const data = this.store.registroData();
		return !!data && (!!data.esRecuperacion || !isOffScheduleDate(data.fecha, diaSemanaEsperado));
	}

	/** El profesor declaró la fecha cargada como recuperación (`INV-AC10`); viaja al guardar. */
	declararRecuperacion(fecha: string, motivo: string): void {
		this.store.setRecuperacion(fecha, motivo);
	}
	// #endregion

	// #region Comandos de estado
	setEstudianteEstado(estudianteId: number, estado: EstadoAsistenciaCurso): void {
		this.store.updateEstudianteEstado(estudianteId, estado);
	}

	setEstudianteJustificacion(estudianteId: number, justificacion: string | null): void {
		this.store.updateEstudianteJustificacion(estudianteId, justificacion);
	}

	resetAsistencia(): void {
		this.registroLoader.cancel();
		this.resumenLoader.cancel();
		this.store.reset();
	}
	// #endregion

	// #endregion
}
