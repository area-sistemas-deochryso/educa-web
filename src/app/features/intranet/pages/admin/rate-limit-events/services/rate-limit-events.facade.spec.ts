import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { of, throwError } from 'rxjs';

import { WalFacadeHelper } from '@core/services/wal';

import { RateLimitEventFiltro, RateLimitEventListaDto, RateLimitStats } from '../models';
import { RateLimitEventsFacade } from './rate-limit-events.facade';
import { RateLimitEventsService } from './rate-limit-events.service';
import { RateLimitEventsStore } from './rate-limit-events.store';

const mockItems: RateLimitEventListaDto[] = [
	{
		id: 1,
		correlationId: 'corr-1',
		endpoint: '/api/reports/heavy',
		httpMethod: 'GET',
		policy: 'heavy',
		usuarioDniMasked: '***5678',
		usuarioRol: 'Director',
		limiteEfectivo: null,
		tokensConsumidos: null,
		fueRechazado: true,
		ipAddress: '10.0.0.1',
		fecha: '2026-04-21T10:00:00',
	},
];

const mockStats: RateLimitStats = {
	horas: 24,
	desde: '2026-04-20T10:00:00',
	total: 42,
	totalRechazados: 40,
	topRoles: [{ key: 'Estudiante', total: 30, rechazados: 28 }],
	topEndpoints: [{ key: '/api/reports/heavy', total: 20, rechazados: 20 }],
};

function createApi() {
	return {
		listar: vi.fn((filtro: RateLimitEventFiltro) =>
			of({ data: mockItems, page: filtro.page ?? 1, pageSize: filtro.pageSize ?? 20, total: mockItems.length }),
		),
		getStats: vi.fn().mockReturnValue(of(mockStats)),
		exportarCsv: vi.fn().mockReturnValue(of(new Blob(['csv']))),
		eliminar: vi.fn().mockReturnValue(of(1)),
		eliminarAnteriores: vi.fn().mockReturnValue(of(7)),
	};
}

describe('RateLimitEventsFacade', () => {
	let facade: RateLimitEventsFacade;
	let store: RateLimitEventsStore;
	let api: ReturnType<typeof createApi>;

	beforeEach(() => {
		api = createApi();
		TestBed.configureTestingModule({
			providers: [
				RateLimitEventsFacade,
				RateLimitEventsStore,
				{ provide: RateLimitEventsService, useValue: api },
				{
					provide: WalFacadeHelper,
					// Ejecuta el http$ y despacha onCommit/onError como lo haría el WAL en server-confirmed.
					useValue: {
						execute: vi.fn((cfg: { http$: () => ReturnType<typeof of>; onCommit: (r: unknown) => void; onError: (e: unknown) => void }) =>
							cfg.http$().subscribe({ next: (r) => cfg.onCommit(r), error: (e) => cfg.onError(e) }),
						),
					},
				},
			],
		});
		facade = TestBed.inject(RateLimitEventsFacade);
		store = TestBed.inject(RateLimitEventsStore);
	});

	it('loadData carga stats y eventos y marca tableReady', () => {
		facade.loadData();

		expect(api.getStats).toHaveBeenCalledWith(24);
		expect(api.listar).toHaveBeenCalledTimes(1);
		expect(store.items()).toEqual(mockItems);
		expect(store.stats()).toEqual(mockStats);
		expect(store.tableReady()).toBe(true);
		expect(store.loading()).toBe(false);
		expect(store.loadingStats()).toBe(false);
	});

	it('loadData con error en listar setea error y no propaga', () => {
		api.listar.mockReturnValueOnce(throwError(() => new Error('429 Too Many Requests')));

		facade.loadData();

		expect(store.error()).toBe('No se pudieron cargar los eventos');
		expect(store.loading()).toBe(false);
		expect(store.tableReady()).toBe(true);
	});

	it('loadData con error en getStats no rompe la lista', () => {
		api.getStats.mockReturnValueOnce(throwError(() => new Error('boom')));

		facade.loadData();

		expect(store.stats()).toBeNull();
		expect(store.items()).toEqual(mockItems); // lista sigue funcionando
	});

	it('updateFilter mergea filtro y redispara listar', () => {
		facade.loadData();
		api.listar.mockClear();

		facade.updateFilter({ rol: 'Director' });

		expect(store.filter().rol).toBe('Director');
		expect(api.listar).toHaveBeenCalledWith(
			expect.objectContaining({ rol: 'Director', page: 1, pageSize: 20 }),
		);
	});

	it('clearFilters resetea a default y redispara listar', () => {
		facade.updateFilter({ rol: 'Profesor', soloRechazados: true });
		api.listar.mockClear();

		facade.clearFilters();

		expect(store.filter().rol).toBeNull();
		expect(store.filter().soloRechazados).toBe(false);
		expect(api.listar).toHaveBeenCalledTimes(1);
	});

	it('loadPage actualiza page/pageSize y redispara listar', () => {
		facade.loadData();
		api.listar.mockClear();

		facade.loadPage(3, 50);

		expect(store.page()).toBe(3);
		expect(store.pageSize()).toBe(50);
		expect(api.listar).toHaveBeenCalledWith(
			expect.objectContaining({ page: 3, pageSize: 50 }),
		);
	});

	it('exportarCsv llama al service con el filtro actual', () => {
		const filter = store.filter();
		facade.exportarCsv();

		expect(api.exportarCsv).toHaveBeenCalledTimes(1);
		expect(api.exportarCsv).toHaveBeenCalledWith(filter);
	});

	it('openDetail abre el drawer con el item seleccionado', () => {
		facade.openDetail(mockItems[0]);

		expect(store.drawerVisible()).toBe(true);
		expect(store.selectedItem()).toEqual(mockItems[0]);
	});

	it('closeDrawer limpia el estado del drawer', () => {
		facade.openDetail(mockItems[0]);
		facade.closeDrawer();

		expect(store.drawerVisible()).toBe(false);
		expect(store.selectedItem()).toBeNull();
	});

	it('eliminar borra por id y recarga lista y stats', () => {
		facade.eliminar(mockItems[0]);

		expect(api.eliminar).toHaveBeenCalledWith([1]);
		expect(api.listar).toHaveBeenCalledTimes(1);
		expect(api.getStats).toHaveBeenCalledTimes(1);
	});

	it('eliminarAnteriores envía los días de retención y recarga', () => {
		facade.eliminarAnteriores(30);

		expect(api.eliminarAnteriores).toHaveBeenCalledWith(30);
		expect(api.listar).toHaveBeenCalledTimes(1);
	});

	it('si el borrado falla, no recarga la lista', () => {
		api.eliminar.mockReturnValue(throwError(() => new Error('boom')));

		facade.eliminar(mockItems[0]);

		expect(api.listar).not.toHaveBeenCalled();
	});
});
