import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';

import { HubWidgetsFacade } from './hub-widgets.facade';
import { HubQueryCache } from './hub-query-cache.service';
import { PermissionsService } from '@core/services';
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
import { PagosApiService } from '@features/intranet/pages/admin/pagos/services/pagos-api.service';
import { AttendancesAdminService } from '@features/intranet/pages/admin/attendances/services';
import { TicketAdminService } from '@features/intranet/pages/admin/ayuda-tickets/services/ticket-admin.service';

function setup() {
	const panel = vi.fn(() => of({}));
	const listar = vi.fn(() => of({ total: 3 }));
	const obtenerEstadisticas = vi.fn(() => of(null));
	const getBandejaJust = vi.fn(() => of([]));
	const getBandejaTickets = vi.fn(() => of([]));
	const stub = (token: unknown, useValue: unknown = {}) => ({ provide: token, useValue });
	TestBed.configureTestingModule({
		providers: [
			stub(PermissionsService),
			stub(DiagnosticoDbService),
			stub(RuntimeHealthService),
			stub(AdminRendimientoApiService),
			stub(ClassroomsAdminApiService),
			stub(CursosService),
			stub(SchedulesApiService),
			stub(EventsCalendarService),
			stub(NotificacionesAdminService),
			stub(FichasApiService, { listar }),
			stub(JustificacionAsistenciaBandejaApiService, { getBandeja: getBandejaJust }),
			stub(PagosApiService, { panel }),
			stub(AttendancesAdminService, { obtenerEstadisticas }),
			stub(TicketAdminService, { getBandeja: getBandejaTickets }),
		],
	});
	return {
		facade: TestBed.inject(HubWidgetsFacade),
		cache: TestBed.inject(HubQueryCache),
		panel,
		listar,
		obtenerEstadisticas,
		getBandejaJust,
		getBandejaTickets,
	};
}

describe('HubWidgetsFacade cached queries (pagos, asistencia, ayuda)', () => {
	it('calls each service once for two consecutive loads', () => {
		const s = setup();
		for (let i = 0; i < 2; i++) {
			s.facade.getCachedCobranzaPanel('2026-12-22').subscribe();
			s.facade.getCachedFichasEnProceso().subscribe();
			s.facade.getCachedAttendanceStats('2026-12-22').subscribe();
			s.facade.getCachedPendingJustifications().subscribe();
			s.facade.getCachedTicketsBandeja().subscribe();
		}
		expect(s.panel).toHaveBeenCalledTimes(1);
		expect(s.listar).toHaveBeenCalledTimes(1);
		expect(s.obtenerEstadisticas).toHaveBeenCalledTimes(1);
		expect(s.getBandejaJust).toHaveBeenCalledTimes(1);
		expect(s.getBandejaTickets).toHaveBeenCalledTimes(1);
	});

	it('force (refresh button) skips the cache', () => {
		const s = setup();
		s.facade.getCachedTicketsBandeja().subscribe();
		s.facade.getCachedTicketsBandeja(true).subscribe();
		expect(s.getBandejaTickets).toHaveBeenCalledTimes(2);
	});

	it('a different date is a different key', () => {
		const s = setup();
		s.facade.getCachedAttendanceStats('2026-12-22').subscribe();
		s.facade.getCachedAttendanceStats('2026-12-23').subscribe();
		expect(s.obtenerEstadisticas).toHaveBeenCalledTimes(2);
	});
});
