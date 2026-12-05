import { Injectable, inject, DestroyRef } from '@angular/core';
import { StudentSchedulesStore } from './estudiante-horarios.store';
import { EstudianteApiService } from '../../services/estudiante-api.service';
import { createLoader, facadeErrorHandler } from '@core/helpers';
import { ErrorHandlerService } from '@core/services/error';
import { SmartNotificationService } from '@core/services/notifications';

@Injectable({ providedIn: 'root' })
export class StudentSchedulesFacade {
	// #region Dependencias
	private readonly store = inject(StudentSchedulesStore);
	private readonly api = inject(EstudianteApiService);
	private readonly smartNotif = inject(SmartNotificationService);
	private readonly loader = createLoader({
		tag: 'StudentSchedulesFacade',
		destroyRef: inject(DestroyRef),
		errHandler: facadeErrorHandler({ tag: 'StudentSchedulesFacade', errorHandler: inject(ErrorHandlerService) }),
		setLoading: (loading) => this.store.setLoading(loading),
	});
	// #endregion

	// #region Estado expuesto
	readonly vm = this.store.vm;
	// #endregion

	// #region Comandos
	loadData(): void {
		this.store.setError(null);

		this.loader.run(this.api.getMisHorarios(), {
			action: 'cargar horarios del estudiante',
			onData: (horarios) => {
				this.store.setHorarios(horarios);
				this.smartNotif.saveHorarioSnapshot(horarios);
			},
			onError: () => this.store.setError('No se pudieron cargar los horarios'),
			notify: false,
		});
	}
	// #endregion
}
