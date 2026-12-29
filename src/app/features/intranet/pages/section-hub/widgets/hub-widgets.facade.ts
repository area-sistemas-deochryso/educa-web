import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map } from 'rxjs';

import { PermissionsService } from '@core/services';

import { HubQueryCache } from './hub-query-cache.service';

import { DiagnosticoDbService } from '@features/intranet/pages/admin/sistema/diagnostico-db/services/diagnostico-db.service';
import { RuntimeHealthService } from '@features/intranet/pages/admin/sistema/runtime-health/services/runtime-health.service';
import { FichasApiService } from '@features/intranet/pages/admin/matricula/services/fichas-api.service';
import { AdminRendimientoApiService } from '@features/intranet/pages/admin/admin-rendimiento/services/admin-rendimiento-api.service';
import { ClassroomsAdminApiService } from '@features/intranet/pages/admin/classrooms/services/salones-admin-api.service';
import { CursosService } from '@features/intranet/pages/admin/cursos/services/cursos.service';
import { SchedulesApiService } from '@features/intranet/pages/admin/schedules/services/horarios-api.service';
import { EventsCalendarService } from '@features/intranet/pages/admin/events-calendar/services/eventos-calendario.service';
import { NotificacionesAdminService } from '@features/intranet/pages/admin/notificaciones-admin/services/notificaciones-admin.service';
import { JustificacionAsistenciaBandejaApiService } from '@features/intranet/shared/services/justificacion-asistencia/justificacion-asistencia-bandeja-api.service';
import { FICHA_SITUACION } from '@data/models';
import { PagosApiService } from '@features/intranet/pages/admin/pagos/services/pagos-api.service';
import { AttendancesAdminService } from '@features/intranet/pages/admin/attendances/services';
import { TicketAdminService } from '@features/intranet/pages/admin/ayuda-tickets/services/ticket-admin.service';
import { UsersService } from '@features/intranet/pages/admin/users/services/usuarios.service';
import { AuditoriaCorreosService } from '@features/intranet/pages/admin/auditoria-correos/services/auditoria-correos.service';

/** Opciones de lectura de los widgets: `force` salta la caché (botón refrescar). */
export interface HubReadOptions {
	force?: boolean;
}

const TTL_LIVE_MS = 15_000;
const TTL_SHORT_MS = 60_000;
const TTL_STATIC_MS = 300_000;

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
	private readonly cache = inject(HubQueryCache);

	private readonly eventsApi = inject(EventsCalendarService);
	private readonly notificationsApi = inject(NotificacionesAdminService);

	listFichas(...args: Parameters<FichasApiService['listar']>): ReturnType<FichasApiService['listar']> {
		return this.fichasApi.listar(...args);
	}

	getRuntimeHealthSnapshot(opts: HubReadOptions = {}): ReturnType<RuntimeHealthService['getSnapshot']> {
		return this.cache.get('hub:diagnostico:runtime', () => this.runtimeHealthApi.getSnapshot(), { ttlMs: TTL_LIVE_MS, force: opts.force });
	}

	getActiveDbBlocking(opts: HubReadOptions = {}): ReturnType<DiagnosticoDbService['getActiveBlocking']> {
		return this.cache.get('hub:diagnostico:blocking', () => this.dbDiagnosticsApi.getActiveBlocking(), { ttlMs: TTL_LIVE_MS, force: opts.force });
	}

	getTopDbQueries(top = 10, opts: HubReadOptions = {}): ReturnType<DiagnosticoDbService['getTopQueries']> {
		return this.cache.get(`hub:diagnostico:top-queries:${top}`, () => this.dbDiagnosticsApi.getTopQueries(top), {
			ttlMs: TTL_SHORT_MS,
			force: opts.force,
		});
	}

	getPendingJustifications():ReturnType<JustificacionAsistenciaBandejaApiService['getBandeja']> {
		return this.justificationsApi.getBandeja();
	}

	/** Catálogo de capabilities + matriz rol x capability (los datos del widget de Permisos). */
	getCapabilityOverview(opts: HubReadOptions = {}) {
		const cached = { ttlMs: TTL_STATIC_MS, force: opts.force };
		return forkJoin({
			catalog: this.cache.get('hub:permisos:catalog', () => this.permissionsApi.getCapabilityCatalog(), cached),
			matrix: this.cache.get('hub:permisos:matrix', () => this.permissionsApi.getRolCapabilityMatrix(), cached),
		});
	}

	getCursosStats(opts: HubReadOptions = {}): ReturnType<CursosService['getEstadisticas']> {
		return this.cache.get('hub:academico:cursos-stats', () => this.cursosApi.getEstadisticas(), { ttlMs: TTL_STATIC_MS, force: opts.force });
	}

	getSalonesAdmin(
		anio: number,
		esVerano: boolean,
		nivel?: string,
		opts: HubReadOptions = {},
	): ReturnType<ClassroomsAdminApiService['getSalonesAdmin']> {
		return this.cache.get(`hub:academico:salones:${anio}:${esVerano}:${nivel ?? ''}`, () => this.salonesApi.getSalonesAdmin(anio, esVerano, nivel), {
			ttlMs: TTL_STATIC_MS,
			force: opts.force,
		});
	}

	getHorarios(opts: HubReadOptions = {}): ReturnType<SchedulesApiService['getAll']> {
		return this.cache.get('hub:academico:horarios', () => this.horariosApi.getAll(), { ttlMs: TTL_STATIC_MS, force: opts.force });
	}

	getInstitutionalPerformance(opts: HubReadOptions = {}): ReturnType<AdminRendimientoApiService['getInstitucional']> {
		return this.cache.get('hub:academico:rendimiento', () => this.rendimientoApi.getInstitucional(), { ttlMs: TTL_STATIC_MS, force: opts.force });
	}

	getActiveEvents(year: number, opts: HubReadOptions = {}): ReturnType<EventsCalendarService['getActivosPorAnio']> {
		return this.cache.get(`hub:comunicacion:events:${year}`, () => this.eventsApi.getActivosPorAnio(year), { ttlMs: TTL_SHORT_MS, force: opts.force });
	}

	listNotifications(
		args: Parameters<NotificacionesAdminService['listar']>,
		opts: HubReadOptions = {},
	): ReturnType<NotificacionesAdminService['listar']> {
		return this.cache.get(`hub:comunicacion:notifications:${JSON.stringify(args)}`, () => this.notificationsApi.listar(...args), {
			ttlMs: TTL_SHORT_MS,
			force: opts.force,
		});
	}

	// #region Consultas cacheadas: pagos, asistencia y ayuda (HubQueryCache; `force` = botón refrescar)
	private readonly pagosApi = inject(PagosApiService);
	private readonly attendanceStatsApi = inject(AttendancesAdminService);
	private readonly ticketsApi = inject(TicketAdminService);

	/** Panel de cobranza del día (120 s). La clave incluye la fecha. */
	getCachedCobranzaPanel(dateKey: string, force = false): ReturnType<PagosApiService['panel']> {
		return this.cache.get(`hub:pagos:panel:${dateKey}`, () => this.pagosApi.panel(), {
			ttlMs: 120_000,
			force,
		});
	}

	/** Total de fichas en proceso (pageSize 1: solo se usa el conteo). */
	getCachedFichasEnProceso(force = false): ReturnType<FichasApiService['listar']> {
		return this.cache.get(
			'hub:pagos:fichas-en-proceso',
			() => this.fichasApi.listar({ situacion: FICHA_SITUACION.EnProceso, page: 1, pageSize: 1 }),
			{ ttlMs: 120_000, force },
		);
	}

	/** Estadísticas de asistencia de un día (60 s). */
	getCachedAttendanceStats(date: string, force = false): ReturnType<AttendancesAdminService['obtenerEstadisticas']> {
		return this.cache.get(
			`hub:asistencia:stats:${date}`,
			() => this.attendanceStatsApi.obtenerEstadisticas(date),
			{ ttlMs: 60_000, force },
		);
	}

	/** Bandeja de justificaciones (60 s); el conteo de pendientes se deriva en el widget. */
	getCachedPendingJustifications(force = false): ReturnType<JustificacionAsistenciaBandejaApiService['getBandeja']> {
		return this.cache.get('hub:asistencia:justificaciones-bandeja', () => this.justificationsApi.getBandeja(), {
			ttlMs: 60_000,
			force,
		});
	}

	/** Conteo de justificaciones pendientes (60 s) sin traer la bandeja completa. */
	getCachedPendingJustificationsCount(force = false): Observable<number> {
		return this.cache
			.get('hub:asistencia:justificaciones-resumen', () => this.justificationsApi.getResumen(), { ttlMs: 60_000, force })
			.pipe(map((r) => r.pendientes));
	}

	/** Bandeja de tickets sin filtro de estado (60 s). */
	getCachedTicketsBandeja(force = false): ReturnType<TicketAdminService['getBandeja']> {
		return this.cache.get('hub:ayuda:bandeja:todos', () => this.ticketsApi.getBandeja(), {
			ttlMs: 60_000,
			force,
		});
	}
	// #endregion

	// #region Consultas cacheadas: personas (HubQueryCache; `force` = botón refrescar)
	private readonly usersApi = inject(UsersService);
	private readonly emailAuditApi = inject(AuditoriaCorreosService);

	/** Totales de personas por rol y estado (120 s). */
	getCachedUsuariosEstadisticas(force = false): ReturnType<UsersService['obtenerEstadisticas']> {
		return this.cache.get('hub:personas:estadisticas', () => this.usersApi.obtenerEstadisticas(), { ttlMs: 120_000, force });
	}

	/** Total de estudiantes sin correo de apoderado (pageSize 1: solo se usa el conteo; 120 s). */
	getCachedSinCorreoApoderadoCount(force = false): Observable<number> {
		return this.cache
			.get(
				'hub:personas:sin-correo-apoderado',
				() => this.usersApi.listarUsuariosPaginado(1, 1, 'Estudiante', undefined, undefined, undefined, null, null, true),
				{ ttlMs: 120_000, force },
			)
			.pipe(map((r) => r.total));
	}

	/** Auditoría de correos inválidos o ausentes (120 s). */
	getCachedAuditoriaCorreos(force = false): ReturnType<AuditoriaCorreosService['listar']> {
		return this.cache.get('hub:personas:auditoria-correos', () => this.emailAuditApi.listar(), { ttlMs: 120_000, force });
	}
	// #endregion
}
