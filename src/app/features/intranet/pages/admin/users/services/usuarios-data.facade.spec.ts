// * Behavior tests for UsersDataFacade — flags de carga (loading) vs mutación (saving).
// Verifica que una carga que termina no apague el indicador de una mutación en curso (brief 1035).
// #region Imports
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { of, Subject } from 'rxjs';

import { UsersDataFacade } from './usuarios-data.facade';
import { UsersStore } from './usuarios.store';
import { UsersService } from './usuarios.service';
import { SedesApiService } from './sedes-api.service';
import { ClassroomsApiService } from '@features/intranet/pages/admin/schedules/services/salones-api.service';
import { ErrorHandlerService, SwService, WalFacadeHelper, WalCrossTabRefetchService } from '@core/services';
import type { UsuarioLista } from '../models';

// #endregion

// #region Fixtures
interface Paginado {
	data: UsuarioLista[];
	total: number;
	page: number;
	pageSize: number;
	totalPages: number;
	hasNextPage: boolean;
	hasPreviousPage: boolean;
}

const usuario: UsuarioLista = {
	id: 1, dni: '11111111', nombres: 'Juan', apellidos: 'Pérez', nombreCompleto: 'Juan Pérez',
	rol: 'Director', estado: true, fechaRegistro: '2025-01-01', sedeId: 1, rowVersion: 'v1',
};

const pagina: Paginado = {
	data: [usuario], total: 1, page: 1, pageSize: 10, totalPages: 1, hasNextPage: false, hasPreviousPage: false,
};
// #endregion

describe('UsersDataFacade — loading vs saving', () => {
	let facade: UsersDataFacade;
	let store: UsersStore;
	let lista$: Subject<Paginado>;
	let api: { obtenerEstadisticas: ReturnType<typeof vi.fn>; listarUsuariosPaginado: ReturnType<typeof vi.fn> };

	beforeEach(() => {
		lista$ = new Subject<Paginado>();
		api = {
			obtenerEstadisticas: vi.fn().mockReturnValue(of(null)),
			listarUsuariosPaginado: vi.fn().mockImplementation(() => lista$),
		};

		TestBed.configureTestingModule({
			providers: [
				UsersDataFacade,
				UsersStore,
				{ provide: UsersService, useValue: api },
				{ provide: ClassroomsApiService, useValue: { listar: vi.fn().mockReturnValue(of([])) } },
				{ provide: SedesApiService, useValue: { listar: vi.fn().mockReturnValue(of([])) } },
				{ provide: ErrorHandlerService, useValue: { showError: vi.fn(), showWarning: vi.fn() } },
				{
					provide: SwService,
					useValue: { cacheUpdated$: new Subject(), invalidateCacheByPattern: vi.fn().mockResolvedValue(undefined) },
				},
				{ provide: WalFacadeHelper, useValue: { hasPendingForResource: vi.fn().mockResolvedValue(false) } },
				{ provide: WalCrossTabRefetchService, useValue: { subscribe: vi.fn() } },
			],
		});

		facade = TestBed.inject(UsersDataFacade);
		store = TestBed.inject(UsersStore);
	});

	// #region loadData
	describe('loadData', () => {
		it('enciende loading mientras carga y lo apaga al terminar', () => {
			facade.loadData();
			expect(store.loading()).toBe(true);

			lista$.next(pagina);
			lista$.complete();

			expect(store.loading()).toBe(false);
			expect(store.items()).toEqual([usuario]);
		});

		it('al terminar no apaga el indicador de una mutación en curso', () => {
			store.setSaving(true);
			facade.loadData();

			lista$.next(pagina);
			lista$.complete();

			expect(store.loading()).toBe(false);
			expect(store.saving()).toBe(true);
			expect(store.vm().loading).toBe(true);
		});
	});
	// #endregion

	// #region refreshUsuariosOnly
	describe('refreshUsuariosOnly', () => {
		it('visible: enciende loading y lo apaga al terminar', () => {
			facade.refreshUsuariosOnly();
			expect(store.loading()).toBe(true);

			lista$.next(pagina);
			lista$.complete();

			expect(store.loading()).toBe(false);
			expect(store.items()).toEqual([usuario]);
		});

		it('visible: al terminar no apaga el indicador de una mutación en curso', () => {
			store.setSaving(true);
			facade.refreshUsuariosOnly();

			lista$.next(pagina);
			lista$.complete();

			expect(store.saving()).toBe(true);
			expect(store.vm().loading).toBe(true);
		});

		it('silent: nunca toca loading, pero sí actualiza la lista', () => {
			facade.refreshUsuariosOnly(true);
			expect(store.loading()).toBe(false);

			lista$.next(pagina);
			lista$.complete();

			expect(store.loading()).toBe(false);
			expect(store.items()).toEqual([usuario]);
		});

		it('silent: terminar no apaga la carga visible que sigue en curso', () => {
			const visible$ = new Subject<Paginado>();
			const silencioso$ = new Subject<Paginado>();
			api.listarUsuariosPaginado.mockReturnValueOnce(visible$).mockReturnValueOnce(silencioso$);

			facade.refreshUsuariosOnly();
			facade.refreshUsuariosOnly(true);
			silencioso$.next(pagina);
			silencioso$.complete();

			expect(store.loading()).toBe(true);
		});
	});
	// #endregion

	// #region Personal (varios cargos)
	describe('Personal sin cargo elegido', () => {
		const cargos = ['Director', 'Asistente Administrativo', 'Promotor', 'Coordinador Académico'];

		function respuestaPorCargo(rol: string): Paginado {
			const i = cargos.indexOf(rol);
			return {
				...pagina,
				data: [{ ...usuario, id: i + 1, rol, nombreCompleto: `Persona ${cargos.length - i}` }],
				total: 1,
			};
		}

		beforeEach(() => {
			api.listarUsuariosPaginado.mockImplementation(
				(_page: number, _size: number, rol: string) => of(respuestaPorCargo(rol)),
			);
			store.setActiveTab('admin');
		});

		it('pide cada cargo por separado y une el resultado ordenado por nombre', () => {
			facade.refreshUsuariosOnly(true);

			expect(api.listarUsuariosPaginado).toHaveBeenCalledTimes(cargos.length);
			expect(api.listarUsuariosPaginado.mock.calls.map((c) => c[2]).sort()).toEqual([...cargos].sort());
			expect(store.items().map((u) => u.nombreCompleto)).toEqual(['Persona 1', 'Persona 2', 'Persona 3', 'Persona 4']);
			expect(store.totalRecords()).toBe(cargos.length);
		});

		it('con un cargo elegido pide solo ese rol al servidor', () => {
			store.setFilterRol('Promotor');

			facade.refreshUsuariosOnly(true);

			expect(api.listarUsuariosPaginado).toHaveBeenCalledTimes(1);
			expect(api.listarUsuariosPaginado.mock.calls[0][2]).toBe('Promotor');
		});
	});
	// #endregion
});
