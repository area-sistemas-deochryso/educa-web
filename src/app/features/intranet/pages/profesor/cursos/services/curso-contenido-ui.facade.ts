import { Injectable, inject, DestroyRef } from '@angular/core';
import { createLoader, facadeErrorHandler, resolveErrorMessage, withRetry } from '@core/helpers';
import { ErrorHandlerService } from '@core/services';
import { UI_SUMMARIES, UI_ATTACHMENT_MESSAGES } from '@shared/constants';
import { ProfesorApiService } from '../../services/profesor-api.service';
import { CursoContenidoStore } from './curso-contenido.store';
import { CursoContenidoEvaluacionFacade } from './curso-contenido-evaluacion.facade';
import { ContenidoTareaTipo, CursoContenidoSemanaDto, CursoContenidoTareaDto } from '../../models';

/**
 * Facade for UI state: dialog visibility, student files/submissions data loading.
 *
 * @example
 * const facade = inject(CursoContenidoUiFacade);
 * facade.openSemanaEditDialog(semana);
 */
@Injectable({ providedIn: 'root' })
export class CursoContenidoUiFacade {
	// #region Dependencias
	private readonly api = inject(ProfesorApiService);
	private readonly store = inject(CursoContenidoStore);
	private readonly errorHandler = inject(ErrorHandlerService);
	private readonly destroyRef = inject(DestroyRef);
	private readonly evaluacionFacade = inject(CursoContenidoEvaluacionFacade);
	private readonly errHandler = facadeErrorHandler({ tag: 'CursoContenidoUiFacade', errorHandler: this.errorHandler });
	private readonly studentFilesLoader = createLoader({
		tag: 'CursoContenidoUiFacade',
		destroyRef: this.destroyRef,
		errHandler: this.errHandler,
		setLoading: (loading) => this.store.setStudentFilesLoading(loading),
	});
	private readonly taskSubmissionsLoader = createLoader({
		tag: 'CursoContenidoUiFacade',
		destroyRef: this.destroyRef,
		errHandler: this.errHandler,
		setLoading: (loading) => this.store.setTaskSubmissionsLoading(loading),
	});
	// #endregion

	// #region Estado expuesto
	readonly vm = this.store.vm;
	// #endregion

	// #region Dialog commands

	/** Open the week edit dialog with a selected week. */
	openSemanaEditDialog(semana: CursoContenidoSemanaDto): void {
		this.store.openSemanaEditDialog(semana);
	}

	/** Close the week edit dialog and clear selection. */
	closeSemanaEditDialog(): void {
		this.store.closeSemanaEditDialog();
	}

	/** Open the task dialog with an existing task or null for create. */
	openTareaDialog(tarea: CursoContenidoTareaDto | null, tipoInicial: ContenidoTareaTipo = 'TAREA'): void {
		this.store.openTareaDialog(tarea, tipoInicial);
		if (!tarea) this.evaluacionFacade.cargarCupoPeso();
	}

	/** Close the task dialog and clear selection. */
	closeTareaDialog(): void {
		this.store.closeTareaDialog();
	}

	/** Open archivos summary sub-modal. */
	openArchivosSummaryDialog(): void {
		this.store.openArchivosSummaryDialog();
	}

	/** Close archivos summary sub-modal. */
	closeArchivosSummaryDialog(): void {
		this.store.closeArchivosSummaryDialog();
	}

	/** Open tareas summary sub-modal. */
	openTareasSummaryDialog(): void {
		this.store.openTareasSummaryDialog();
	}

	/** Close tareas summary sub-modal. */
	closeTareasSummaryDialog(): void {
		this.store.closeTareasSummaryDialog();
	}

	// #endregion
	// #region Student files

	/**
	 * Load student files and open the sub-modal.
	 *
	 * @param contenidoId Content id.
	 */
	openStudentFilesDialog(contenidoId: number): void {
		if (this.store.studentFilesLoading()) return;
		this.store.openStudentFilesDialog();

		// Toast con mensaje propio de adjuntos (no el de `facadeErrorHandler`): se conserva tal cual.
		this.studentFilesLoader.run(
			this.api.getArchivosEstudiantes(contenidoId).pipe(withRetry({ tag: 'CursoContenidoUiFacade:loadStudentFiles' })),
			{
				action: 'cargar archivos de estudiantes',
				onData: (data) => this.store.setStudentFilesData(data),
				onError: (err) =>
					this.errorHandler.showError(
						UI_SUMMARIES.error,
						resolveErrorMessage(err, UI_ATTACHMENT_MESSAGES.loadStudentFilesFailed),
					),
				notify: false,
			},
		);
	}

	/** Close student files sub-modal. */
	closeStudentFilesDialog(): void {
		this.store.closeStudentFilesDialog();
	}

	// #endregion
	// #region Task submissions

	/**
	 * Load student submissions for a task and open the dialog.
	 *
	 * @param tarea Task to view submissions for.
	 */
	openTaskSubmissionsDialog(tarea: CursoContenidoTareaDto): void {
		if (this.store.taskSubmissionsLoading()) return;
		this.store.openTaskSubmissionsDialog(tarea);

		this.taskSubmissionsLoader.run(
			this.api.getArchivosTareaEstudiantes(tarea.id).pipe(withRetry({ tag: 'CursoContenidoUiFacade:loadTaskSubmissions' })),
			{
				action: 'cargar entregas de tarea',
				onData: (data) => this.store.setTaskSubmissionsData(data),
				onError: (err) =>
					this.errorHandler.showError(
						UI_SUMMARIES.error,
						resolveErrorMessage(err, UI_ATTACHMENT_MESSAGES.loadSubmissionsFailed),
					),
				notify: false,
			},
		);
	}

	/** Close student task submissions dialog. */
	closeTaskSubmissionsDialog(): void {
		this.store.closeTaskSubmissionsDialog();
	}

	// #endregion
	// #region Misc UI

	/** Set the active semana ID for tarea creation/editing context. */
	setActiveSemanaId(id: number | null): void {
		this.store.setActiveSemanaId(id);
	}

	// #endregion
}
