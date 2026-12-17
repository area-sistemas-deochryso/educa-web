// * Tests the request each grupos command really sends: the WAL engine uses `endpoint`, not `http$`.
// #region Imports
import { HttpClient, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ErrorHandlerService, WalFacadeHelper } from '@core/services';
import type { WalMutationConfig } from '@core/services/wal';

import { GruposFacade } from './grupos.facade';
import { GruposStore } from './grupos.store';

// #endregion

// #region Fixtures
const estudiante = (id: number) => ({ estudianteId: id, estudianteNombre: `E${id}`, estudianteDni: `${id}` });
const grupo = (id: number, estudiantes: number[]) => ({
	id,
	cursoContenidoId: 50,
	orden: id,
	estado: true,
	nombre: `Grupo ${id}`,
	estudiantes: estudiantes.map((estudianteId) => ({ id: estudianteId, ...estudiante(estudianteId) })),
});
// #endregion

// #region Tests
describe('GruposFacade requests', () => {
	let facade: GruposFacade;
	let store: GruposStore;
	let httpMock: HttpTestingController;
	let configs: WalMutationConfig<unknown>[];
	const errorHandler = { showError: vi.fn(), showWarning: vi.fn(), showSuccess: vi.fn() };

	/** Mirrors the engine: optimistic entries go out from endpoint/method, server-confirmed run `http$`. */
	const wal = {
		execute: (config: WalMutationConfig<unknown>) => {
			configs.push(config);
			if (config.consistencyLevel === 'server-confirmed') {
				config.http$().subscribe({ next: config.onCommit, error: config.onError });
				return;
			}
			config.optimistic?.apply();
			// Same request as the engine's: DELETE goes without a body.
			TestBed.inject(HttpClient)
				.request(config.method, config.endpoint, { body: config.method === 'DELETE' ? undefined : config.payload })
				.subscribe({ next: config.onCommit, error: config.onError });
		},
	};

	beforeEach(() => {
		configs = [];
		vi.clearAllMocks();
		TestBed.configureTestingModule({
			providers: [
				provideHttpClient(),
				provideHttpClientTesting(),
				GruposFacade,
				GruposStore,
				{ provide: ErrorHandlerService, useValue: errorHandler },
				{ provide: WalFacadeHelper, useValue: wal },
			],
		});
		facade = TestBed.inject(GruposFacade);
		store = TestBed.inject(GruposStore);
		httpMock = TestBed.inject(HttpTestingController);
		store.setContenidoId(50);
		store.setGruposData([grupo(1, [100]), grupo(2, [200])], [estudiante(300)], null);
	});

	afterEach(() => httpMock.verify());

	const path = (req: TestRequest) => `${req.request.method} ${req.request.url.replace(/^.*\/api\/GrupoContenido/, '')}`;
	const next = () => httpMock.expectOne(() => true);

	// #region Endpoint parity with the API service
	it.each([
		['crear', () => facade.crearGrupo('Nuevo')],
		['renombrar', () => facade.actualizarGrupo(1, { nombre: 'X' })],
		['eliminar', () => facade.eliminarGrupo(1)],
		['asignar', () => facade.asignarEstudiantes(1, { estudianteIds: [300] })],
		['quitar por botón', () => facade.removerEstudiante(1, 100)],
		['quitar por arrastre', () => facade.dropEstudiante({ estudianteId: 100, fromGrupoId: 1, toGrupoId: null })],
		['asignar por arrastre', () => facade.dropEstudiante({ estudianteId: 300, fromGrupoId: null, toGrupoId: 1 })],
		['máximo por grupo', () => facade.configurarMaxEstudiantes(10)],
	])('%s: endpoint and method match the API service', (_name, command) => {
		command();
		next(); // request sent from the WAL entry

		configs[0].http$().subscribe();
		const fromService = next().request;

		expect(configs[0].endpoint).toBe(fromService.url);
		expect(configs[0].method).toBe(fromService.method);
	});
	// #endregion

	// #region Move between groups
	const move = () => facade.dropEstudiante({ estudianteId: 100, fromGrupoId: 1, toGrupoId: 2 });

	it('removes first, assigns after and reloads', () => {
		move();

		const remove = next();
		expect(path(remove)).toBe('DELETE /1/estudiante/100');
		expect(store.saving()).toBe(true);
		remove.flush(null);

		const assign = next();
		expect(path(assign)).toBe('POST /2/estudiantes');
		expect(assign.request.body).toEqual({ estudianteIds: [100] });
		assign.flush(null);

		expect(path(next())).toBe('GET /contenido/50');
	});

	it('warns and reloads the real state when assigning fails after removing', () => {
		move();
		next().flush(null);
		next().flush(null, { status: 422, statusText: 'Unprocessable' });

		expect(errorHandler.showWarning).toHaveBeenCalledWith('Estudiante sin grupo', expect.any(String));
		next().flush({ grupos: [grupo(1, []), grupo(2, [200])], estudiantesSinGrupo: [estudiante(100)], maxEstudiantesPorGrupo: null });
		expect(store.estudiantesSinGrupo().map((e) => e.estudianteId)).toEqual([100]);
		expect(store.saving()).toBe(false);
	});

	it('does not assign when removing fails', () => {
		move();
		next().flush(null, { status: 500, statusText: 'Error' });

		expect(path(next())).toBe('GET /contenido/50');
		expect(errorHandler.showWarning).not.toHaveBeenCalled();
	});

	it('does not remove anyone when the target group is full', () => {
		store.setGruposData([grupo(1, [100]), grupo(2, [200])], [], 1);

		move();

		httpMock.expectNone(() => true);
		expect(errorHandler.showWarning).toHaveBeenCalledWith('Grupo lleno', expect.any(String));
	});
	// #endregion
});
// #endregion
