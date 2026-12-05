import { Injectable, inject, DestroyRef } from '@angular/core';
import { createLoader, facadeErrorHandler, withRetry } from '@core/helpers';
import { ErrorHandlerService } from '@core/services/error';
import { SmartNotificationService, CalificacionSnapshot, ActividadSnapshot } from '@core/services/notifications';
import { VistaPromedio } from '../../models';
import { EstudianteApiService } from '../../services/estudiante-api.service';
import { EstudianteNotasStore } from './estudiante-notas.store';

@Injectable({ providedIn: 'root' })
export class EstudianteNotasFacade {
	private readonly api = inject(EstudianteApiService);
	private readonly store = inject(EstudianteNotasStore);
	private readonly smartNotif = inject(SmartNotificationService);
	private readonly loader = createLoader({
		tag: 'EstudianteNotasFacade',
		destroyRef: inject(DestroyRef),
		errHandler: facadeErrorHandler({ tag: 'EstudianteNotasFacade', errorHandler: inject(ErrorHandlerService) }),
		setLoading: (loading) => this.store.setLoading(loading),
	});

	// #region Estado expuesto
	readonly vm = this.store.vm;
	// #endregion

	// #region Comandos
	loadNotas(): void {
		this.store.setError(null);

		this.loader.run(this.api.getMisNotas().pipe(withRetry({ tag: 'EstudianteNotasFacade:loadNotas' })), {
			action: 'cargar notas',
			onData: (cursos) => {
				this.store.setCursos(cursos);
				this.saveSmartSnapshots(cursos);
			},
			onError: () => this.store.setError('No se pudieron cargar las notas'),
			notify: false,
		});
	}

	selectCurso(index: number): void {
		this.store.setSelectedCursoIndex(index);
	}

	setVista(vista: VistaPromedio): void {
		this.store.setVistaActual(vista);
	}
	// #endregion

	// #region Simulador commands
	openSimulador(): void {
		this.store.openSimulador();
	}

	closeSimulador(): void {
		this.store.closeSimulador();
	}

	updateSimulacion(calificacionId: number, nota: number | null): void {
		const curso = this.store.selectedCurso();
		if (!curso) return;
		this.store.updateSimulacion(curso.cursoNombre, calificacionId, nota);
	}

	resetSimulacion(): void {
		const curso = this.store.selectedCurso();
		if (!curso) return;
		this.store.resetSimulacion(curso.cursoNombre);
	}
	// #endregion

	// #region Smart notifications
	private saveSmartSnapshots(cursos: import('../../models').EstudianteMisNotasDto[]): void {
		// Calificaciones snapshot (for detecting new grades)
		const calSnapshots: CalificacionSnapshot[] = cursos.flatMap((c) =>
			c.evaluaciones.map((e) => ({
				cursoNombre: c.cursoNombre,
				evaluacionId: e.id,
				titulo: e.titulo,
				tipo: e.tipo,
				nota: e.nota,
			})),
		);
		this.smartNotif.saveCalificacionSnapshot(calSnapshots);

		// Actividades snapshot (evaluaciones with future dates)
		const actSnapshots: ActividadSnapshot[] = cursos.flatMap((c) =>
			c.evaluaciones
				.filter((e) => e.fechaEvaluacion)
				.map((e) => ({
					cursoNombre: c.cursoNombre,
					titulo: e.titulo,
					tipo: e.tipo,
					fecha: e.fechaEvaluacion,
				})),
		);
		if (actSnapshots.length > 0) {
			this.smartNotif.saveActividadSnapshot(actSnapshots);
		}
	}
	// #endregion
}
