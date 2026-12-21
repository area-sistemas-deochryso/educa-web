// * Tests for MonitoreoHubBadgesFacade — validates cache TTL + refresh on SW cacheUpdated$ (F-SW01 B).
// #region Imports
import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Subject, of, throwError } from 'rxjs';

import { FeedbackReportService } from '@core/services/feedback';
import { SwService, type CacheUpdateEvent } from '@core/services/sw';
import { ErrorGroupsService } from '@features/intranet/pages/admin/error-groups/services';
import { EmailMonitoreoApiService } from '@features/intranet/pages/admin/email-outbox-dashboard-dia/services/email-monitoreo.api.service';
import { EmailOutboxApiService } from '@features/intranet/pages/admin/email-outbox-shared';
import { RateLimitEventsService } from '@features/intranet/pages/admin/rate-limit-events/services';

import { MonitoreoHubBadgesFacade } from './monitoreo-hub-badges.facade';
// #endregion

// #region Mocks
function createMocks() {
	const outboxApi = {
		estadisticas: vi.fn().mockReturnValue(of({ total: 0, enviados: 0, pendientes: 0, fallidos: 0 })),
		deferFailStatus: vi.fn().mockReturnValue(of(null)),
	};
	const monitoreoApi = { getCandidatosBlacklist: vi.fn().mockReturnValue(of([])) };
	const errorGroups = { getCount: vi.fn().mockReturnValue(of(0)) };
	const feedback = { obtenerEstadisticas: vi.fn().mockReturnValue(of({ nuevos: 0, enProgreso: 0 })) };
	const rateLimit = { getStats: vi.fn().mockReturnValue(of({ totalRechazados: 0 })) };
	return { outboxApi, monitoreoApi, errorGroups, feedback, rateLimit };
}
// #endregion

// #region Tests
describe('MonitoreoHubBadgesFacade', () => {
	let facade: MonitoreoHubBadgesFacade;
	let mocks: ReturnType<typeof createMocks>;
	let cacheUpdated$: Subject<CacheUpdateEvent>;

	beforeEach(() => {
		mocks = createMocks();
		cacheUpdated$ = new Subject<CacheUpdateEvent>();

		TestBed.configureTestingModule({
			providers: [
				provideZonelessChangeDetection(),
				MonitoreoHubBadgesFacade,
				{ provide: EmailOutboxApiService, useValue: mocks.outboxApi },
				{ provide: EmailMonitoreoApiService, useValue: mocks.monitoreoApi },
				{ provide: ErrorGroupsService, useValue: mocks.errorGroups },
				{ provide: FeedbackReportService, useValue: mocks.feedback },
				{ provide: RateLimitEventsService, useValue: mocks.rateLimit },
				{ provide: SwService, useValue: { cacheUpdated$: cacheUpdated$.asObservable() } },
			],
		});

		facade = TestBed.inject(MonitoreoHubBadgesFacade);
	});

	it('se crea correctamente', () => {
		expect(facade).toBeDefined();
		expect(facade.badges()).toBeDefined();
		expect(facade.loading()).toBe(false);
	});

	it('la insignia de Bandeja usa el dato de hoy, no el histórico', async () => {
		mocks.outboxApi.estadisticas.mockImplementation((desde?: string) =>
			of({ total: 100, enviados: 37, pendientes: 0, fallidos: desde ? 2 : 63 }),
		);

		await facade.loadAll();

		expect(facade.badges().bandeja.count).toBe(2);
		expect(facade.extras().outbox?.fallidos).toBe(63);
	});

	it('pide «hoy» y «ayer» con la fecha de Lima, no la UTC', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date('2026-12-22T02:00:00Z'));
		try {
			await facade.loadAll();

			expect(mocks.outboxApi.estadisticas).toHaveBeenCalledWith('2026-12-21', '2026-12-21');
			expect(mocks.outboxApi.estadisticas).toHaveBeenCalledWith('2026-12-20', '2026-12-20');
		} finally {
			vi.useRealTimers();
		}
	});

	it('si falla el dato de hoy, Bandeja queda sin datos (INV-S07)', async () => {
		mocks.outboxApi.estadisticas.mockImplementation((desde?: string) =>
			desde ? throwError(() => new Error('boom')) : of({ total: 1, enviados: 1, pendientes: 0, fallidos: 0 }),
		);

		await facade.loadAll();

		expect(facade.badges().bandeja.level).toBe('unknown');
	});

	it('un cacheUpdated$ de un endpoint relevante fuerza refetch', async () => {
		await facade.loadAll();
		mocks.outboxApi.estadisticas.mockClear();

		cacheUpdated$.next({ url: '/api/sistema/email-outbox/estadisticas', originalUrl: '', data: {} });
		await Promise.resolve();
		await Promise.resolve();

		expect(mocks.outboxApi.estadisticas).toHaveBeenCalled();
	});

	it('un cacheUpdated$ de un endpoint no relacionado NO fuerza refetch', async () => {
		await facade.loadAll();
		mocks.outboxApi.estadisticas.mockClear();

		cacheUpdated$.next({ url: '/api/sistema/usuarios/estadisticas', originalUrl: '', data: {} });
		await Promise.resolve();

		expect(mocks.outboxApi.estadisticas).not.toHaveBeenCalled();
	});
});
// #endregion
