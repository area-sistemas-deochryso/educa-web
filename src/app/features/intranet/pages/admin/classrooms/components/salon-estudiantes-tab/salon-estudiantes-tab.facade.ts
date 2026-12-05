import { Injectable, inject, DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { createLoader, facadeErrorHandler, logger, resolveErrorMessage } from '@core/helpers';
import { ErrorHandlerService } from '@core/services';
import { UI_SUMMARIES, UI_SALONES_SUCCESS_MESSAGES, UI_SALONES_ERROR_DETAILS, UI_SALONES_CONFIRM_HEADERS } from '@shared/constants';

import { SalonEstudiantesApiService } from '../../services/salon-estudiantes-api.service';
import { ClassroomStudentsStore } from './salon-estudiantes-tab.store';

/**
 * Orquestación de la tab "Estudiantes" — agregar/transferir/retirar de un salón en curso.
 * Todas las mutaciones esperan confirmación del backend antes de tocar el store
 * (mismo criterio que ClassroomsAdminFacade: INV-U01 es responsabilidad del servidor).
 */
@Injectable({ providedIn: 'root' })
export class ClassroomStudentsFacade {
	// #region Dependencias
	private readonly api = inject(SalonEstudiantesApiService);
	private readonly store = inject(ClassroomStudentsStore);
	private readonly errorHandler = inject(ErrorHandlerService);
	private readonly destroyRef = inject(DestroyRef);
	private readonly errHandler = facadeErrorHandler({ tag: 'ClassroomStudentsFacade', errorHandler: this.errorHandler });
	private readonly estudiantesLoader = createLoader({
		tag: 'ClassroomStudentsFacade',
		destroyRef: this.destroyRef,
		errHandler: this.errHandler,
		setLoading: (loading) => this.store.setLoading(loading),
	});
	private readonly searchLoader = createLoader({
		tag: 'ClassroomStudentsFacade',
		destroyRef: this.destroyRef,
		errHandler: this.errHandler,
		setLoading: (loading) => this.store.setSearchLoading(loading),
	});
	// #endregion

	readonly vm = this.store.vm;

	// #region Carga
	cargarEstudiantes(salonId: number): void {
		this.store.setError(null);

		this.estudiantesLoader.run(this.api.listarPorSalon(salonId), {
			action: 'cargar estudiantes del salón',
			onData: (estudiantes) => this.store.setEstudiantes(estudiantes),
			onError: (err) => this.store.setError(resolveErrorMessage(err, UI_SALONES_ERROR_DETAILS.loadEstudiantesSalon)),
			notify: false,
		});
	}

	buscarSinSalon(query: string): void {
		if (!query || query.trim().length < 2) {
			this.store.clearDisponibles();
			return;
		}

		// Una búsqueda nueva cancela la anterior: el resultado viejo no pisa al nuevo.
		this.searchLoader.run(this.api.buscarSinSalon(query), {
			action: 'buscar estudiantes sin salón',
			onData: (disponibles) => this.store.setDisponibles(disponibles),
			onError: (err) =>
				this.errorHandler.showError(UI_SUMMARIES.error, resolveErrorMessage(err, UI_SALONES_ERROR_DETAILS.buscarEstudiantesSinSalon)),
			notify: false,
		});
	}
	// #endregion

	// #region Comandos
	/** `onAgregado` corre solo si el BE confirmó la matrícula académica (P123 F8 ofrece ahí generar el cargo). */
	agregar(salonId: number, estudianteId: number, onAgregado?: () => void): void {
		this.store.setActionLoading(true);

		this.api
			.agregar(salonId, estudianteId)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: () => {
					this.errorHandler.showSuccess(UI_SALONES_CONFIRM_HEADERS.estudianteAgregado, UI_SALONES_SUCCESS_MESSAGES.estudianteAgregado);
					this.store.clearDisponibles();
					this.store.setActionLoading(false);
					this.cargarEstudiantes(salonId);
					onAgregado?.();
				},
				error: (err) => {
					logger.error('Error al agregar estudiante al salón:', err);
					this.errorHandler.showError(UI_SUMMARIES.error, resolveErrorMessage(err, UI_SALONES_ERROR_DETAILS.agregarEstudiante));
					this.store.setActionLoading(false);
				},
			});
	}

	transferir(salonId: number, estudianteId: number, salonDestinoId: number, confirmar = false): void {
		this.store.setActionLoading(true);

		this.api
			.transferir(salonId, estudianteId, { salonDestinoId, confirmar })
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (resultado) => {
					this.store.setActionLoading(false);
					if (resultado.requiereConfirmacion) {
						this.store.setPendingConfirm({
							accion: 'transferir',
							estudianteId,
							advertencias: resultado.advertencias,
							salonDestinoId,
						});
						return;
					}
					this.store.setPendingConfirm(null);
					this.errorHandler.showSuccess(UI_SALONES_CONFIRM_HEADERS.estudianteTransferido, UI_SALONES_SUCCESS_MESSAGES.estudianteTransferido);
					this.store.removeEstudiante(estudianteId);
				},
				error: (err) => {
					logger.error('Error al transferir estudiante:', err);
					this.errorHandler.showError(UI_SUMMARIES.error, resolveErrorMessage(err, UI_SALONES_ERROR_DETAILS.transferirEstudiante));
					this.store.setActionLoading(false);
				},
			});
	}

	retirar(salonId: number, estudianteId: number, motivo: string, confirmar = false): void {
		this.store.setActionLoading(true);

		this.api
			.retirar(salonId, estudianteId, { motivo, confirmar })
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (resultado) => {
					this.store.setActionLoading(false);
					if (resultado.requiereConfirmacion) {
						this.store.setPendingConfirm({
							accion: 'retirar',
							estudianteId,
							advertencias: resultado.advertencias,
							motivo,
						});
						return;
					}
					this.store.setPendingConfirm(null);
					this.errorHandler.showSuccess(UI_SALONES_CONFIRM_HEADERS.estudianteRetirado, UI_SALONES_SUCCESS_MESSAGES.estudianteRetirado);
					this.store.removeEstudiante(estudianteId);
				},
				error: (err) => {
					logger.error('Error al retirar estudiante:', err);
					this.errorHandler.showError(UI_SUMMARIES.error, resolveErrorMessage(err, UI_SALONES_ERROR_DETAILS.retirarEstudiante));
					this.store.setActionLoading(false);
				},
			});
	}

	/** Re-envía la acción pendiente con Confirmar=true tras la advertencia mostrada al usuario. */
	confirmarPendiente(salonId: number): void {
		const pending = this.store.pendingConfirm();
		if (!pending) return;

		if (pending.accion === 'transferir' && pending.salonDestinoId !== undefined) {
			this.transferir(salonId, pending.estudianteId, pending.salonDestinoId, true);
		} else if (pending.accion === 'retirar' && pending.motivo !== undefined) {
			this.retirar(salonId, pending.estudianteId, pending.motivo, true);
		}
	}

	cancelarPendiente(): void {
		this.store.setPendingConfirm(null);
	}

	reset(): void {
		this.store.reset();
	}
	// #endregion
}
