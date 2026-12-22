import { Injectable, inject } from '@angular/core';
import { forkJoin } from 'rxjs';

import { PermissionsService } from '@core/services';

import { DiagnosticoDbService } from '@features/intranet/pages/admin/sistema/diagnostico-db/services/diagnostico-db.service';
import { RuntimeHealthService } from '@features/intranet/pages/admin/sistema/runtime-health/services/runtime-health.service';
import { FichasApiService } from '@features/intranet/pages/admin/pagos/services/fichas-api.service';
import { AdminRendimientoApiService } from '@features/intranet/pages/admin/admin-rendimiento/services/admin-rendimiento-api.service';
import { ClassroomsAdminApiService } from '@features/intranet/pages/admin/classrooms/services/salones-admin-api.service';
import { CursosService } from '@features/intranet/pages/admin/cursos/services/cursos.service';
import { SchedulesApiService } from '@features/intranet/pages/admin/schedules/services/horarios-api.service';
import { EventsCalendarService } from '@features/intranet/pages/admin/events-calendar/services/eventos-calendario.service';
import { NotificacionesAdminService } from '@features/intranet/pages/admin/notificaciones-admin/services/notificaciones-admin.service';
import { JustificacionAsistenciaBandejaApiService } from '@features/intranet/shared/services/justificacion-asistencia/justificacion-asistencia-bandeja-api.service';

/** Acceso a datos de los widgets de los hubs (los componentes no llaman a los *-api.service directo). */
@Injectable({ providedIn: 'root' })
export class HubWidgetsFacade {
	private readonly permissionsApi = inject(PermissionsService);
	private readonly fichasApi = inject(FichasApiService);
	private readonly runtimeHealthApi = inject(RuntimeHealthService);
	private readonly dbDiagnosticsApi = inject(DiagnosticoDbService);
	private readonly justificationsApi = inject(JustificacionAsistenciaBandejaApiService);
	private readonly cursosApi = inject(CursosService);
	private readonly salonesApi = inject(ClassroomsAdminApiService);
	private readonly horariosApi = inject(SchedulesApiService);
	private readonly rendimientoApi = inject(AdminRendimientoApiService);

	private readonly eventsApi = inject(EventsCalendarService);
	private readonly notificationsApi = inject(NotificacionesAdminService);

	listFichas(...args: Parameters<FichasApiService['listar']>): ReturnType<FichasApiService['listar']> {
		return this.fichasApi.listar(...args);
	}

	getRuntimeHealthSnapshot(): ReturnType<RuntimeHealthService['getSnapshot']> {
		return this.runtimeHealthApi.getSnapshot();
	}

	getActiveDbBlocking(): ReturnType<DiagnosticoDbService['getActiveBlocking']> {
		return this.dbDiagnosticsApi.getActiveBlocking();
	}

	getTopDbQueries(top = 10): ReturnType<DiagnosticoDbService['getTopQueries']> {
		return this.dbDiagnosticsApi.getTopQueries(top);
	}

	getPendingJustifications():ReturnType<JustificacionAsistenciaBandejaApiService['getBandeja']> {
		return this.justificationsApi.getBandeja();
	}

	/** Catálogo de capabilities + matriz rol x capability (los datos del widget de Permisos). */
	getCapabilityOverview() {
		return forkJoin({
			catalog: this.permissionsApi.getCapabilityCatalog(),
			matrix: this.permissionsApi.getRolCapabilityMatrix(),
		});
	}

	getCursosStats(): ReturnType<CursosService['getEstadisticas']> {
		return this.cursosApi.getEstadisticas();
	}

	getSalonesAdmin(...args: Parameters<ClassroomsAdminApiService['getSalonesAdmin']>): ReturnType<ClassroomsAdminApiService['getSalonesAdmin']> {
		return this.salonesApi.getSalonesAdmin(...args);
	}

	getHorarios(): ReturnType<SchedulesApiService['getAll']> {
		return this.horariosApi.getAll();
	}

	getInstitutionalPerformance(): ReturnType<AdminRendimientoApiService['getInstitucional']> {
		return this.rendimientoApi.getInstitucional();
	}

	getActiveEvents(year: number): ReturnType<EventsCalendarService['getActivosPorAnio']> {
		return this.eventsApi.getActivosPorAnio(year);
	}

	listNotifications(...args: Parameters<NotificacionesAdminService['listar']>): ReturnType<NotificacionesAdminService['listar']> {
		return this.notificationsApi.listar(...args);
	}
}
