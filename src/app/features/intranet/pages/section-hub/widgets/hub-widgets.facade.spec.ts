import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { of } from 'rxjs';

import { PermissionsService } from '@core/services';
import { DiagnosticoDbService } from '@features/intranet/pages/admin/sistema/diagnostico-db/services/diagnostico-db.service';
import { RuntimeHealthService } from '@features/intranet/pages/admin/sistema/runtime-health/services/runtime-health.service';
import { CursosService } from '@features/intranet/pages/admin/cursos/services/cursos.service';
import { ClassroomsAdminApiService } from '@features/intranet/pages/admin/classrooms/services/salones-admin-api.service';
import { NotificacionesAdminService } from '@features/intranet/pages/admin/notificaciones-admin/services/notificaciones-admin.service';
import { HubWidgetsFacade } from './hub-widgets.facade';

describe('HubWidgetsFacade caching', () => {
	const setup = (providers: { provide: unknown; useValue: unknown }[]) => {
		TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), ...providers] });
		return TestBed.inject(HubWidgetsFacade);
	};
	// Los demás servicios no se tocan en estas pruebas: se inyectan como stubs vacíos.
	const stubs = (extra: { provide: unknown; useValue: unknown }[]) => extra;

	it('calls the permissions service once for two consecutive overview loads', () => {
		const permissions = { getCapabilityCatalog: vi.fn(() => of([])), getRolCapabilityMatrix: vi.fn(() => of([])) };
		const facade = setup(stubs([{ provide: PermissionsService, useValue: permissions }]));
		facade.getCapabilityOverview().subscribe();
		facade.getCapabilityOverview().subscribe();
		expect(permissions.getCapabilityCatalog).toHaveBeenCalledTimes(1);
		expect(permissions.getRolCapabilityMatrix).toHaveBeenCalledTimes(1);
		facade.getCapabilityOverview({ force: true }).subscribe();
		expect(permissions.getCapabilityCatalog).toHaveBeenCalledTimes(2);
	});

	it('shares runtime and blocking reads, and keys salones by year and summer flag', () => {
		const runtime = { getSnapshot: vi.fn(() => of({})) };
		const db = { getActiveBlocking: vi.fn(() => of([])), getTopQueries: vi.fn(() => of([])) };
		const salones = { getSalonesAdmin: vi.fn(() => of([])) };
		const cursos = { getEstadisticas: vi.fn(() => of({})) };
		const notifications = { listar: vi.fn(() => of({ data: [] })) };
		const facade = setup(
			stubs([
				{ provide: RuntimeHealthService, useValue: runtime },
				{ provide: DiagnosticoDbService, useValue: db },
				{ provide: ClassroomsAdminApiService, useValue: salones },
				{ provide: CursosService, useValue: cursos },
				{ provide: NotificacionesAdminService, useValue: notifications },
			]),
		);
		for (let i = 0; i < 2; i++) {
			facade.getRuntimeHealthSnapshot().subscribe();
			facade.getActiveDbBlocking().subscribe();
			facade.getTopDbQueries().subscribe();
			facade.getCursosStats().subscribe();
			facade.getSalonesAdmin(2026, false).subscribe();
			facade.listNotifications([2026, 1, 100]).subscribe();
		}
		expect(runtime.getSnapshot).toHaveBeenCalledTimes(1);
		expect(db.getActiveBlocking).toHaveBeenCalledTimes(1);
		expect(db.getTopQueries).toHaveBeenCalledTimes(1);
		expect(cursos.getEstadisticas).toHaveBeenCalledTimes(1);
		expect(salones.getSalonesAdmin).toHaveBeenCalledTimes(1);
		expect(notifications.listar).toHaveBeenCalledTimes(1);
		facade.getSalonesAdmin(2026, true).subscribe();
		expect(salones.getSalonesAdmin).toHaveBeenCalledTimes(2);
	});
});
