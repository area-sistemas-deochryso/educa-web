import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { FichaDetalle, FichaLista } from '@data/models';
import { FichasApiService } from '../services/fichas-api.service';
import { FichasListaFacade } from './fichas-lista.facade';

const respuesta: FichaLista = {
	data: [
		{
			id: 5,
			anio: 2027,
			situacion: 'EN_PROCESO',
			nombreCompleto: 'Rojas Pérez, Lucía',
			documentoTipo: 'DNI',
			documentoNumero: '12345678',
			grado: 'Primero',
			padre: 'Rojas Díaz, Mario',
			madre: null,
			fechaReg: '2026-12-02T10:00:00',
		},
	],
	total: 1,
	page: 1,
	pageSize: 20,
};

function crear(api: Partial<Record<keyof FichasApiService, unknown>>) {
	TestBed.configureTestingModule({
		providers: [FichasListaFacade, { provide: FichasApiService, useValue: api }],
	});
	return TestBed.inject(FichasListaFacade);
}

describe('FichasListaFacade', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('carga la primera página sin filtros', () => {
		const listar = vi.fn(() => of(respuesta));
		const facade = crear({ listar });

		facade.reload();

		expect(listar).toHaveBeenCalledWith({ anio: null, situacion: null, buscar: '', page: 1, pageSize: 20 });
		expect(facade.total()).toBe(1);
		expect(facade.filas()[0].nombreCompleto).toBe('Rojas Pérez, Lucía');
		expect(facade.error()).toBe(false);
	});

	it('una sola consulta por pausa de escritura y vuelve a la página 1', () => {
		const listar = vi.fn(() => of(respuesta));
		const facade = crear({ listar });
		facade.setPage(3, 20);
		listar.mockClear();

		facade.onSearchInput('r');
		facade.onSearchInput('ro');
		facade.onSearchInput('roj');
		expect(listar).not.toHaveBeenCalled();
		vi.advanceTimersByTime(300);

		expect(listar).toHaveBeenCalledTimes(1);
		expect(listar).toHaveBeenCalledWith({ anio: null, situacion: null, buscar: 'roj', page: 1, pageSize: 20 });
	});

	it('cambiar año o situación vuelve a la página 1', () => {
		const listar = vi.fn(() => of(respuesta));
		const facade = crear({ listar });
		facade.setPage(2, 20);

		facade.setAnio(2027);
		expect(facade.page()).toBe(1);
		expect(listar).toHaveBeenLastCalledWith({ anio: 2027, situacion: null, buscar: '', page: 1, pageSize: 20 });

		facade.setPage(2, 20);
		facade.setSituacion('DESCARTADO');
		expect(facade.page()).toBe(1);
		expect(listar).toHaveBeenLastCalledWith({ anio: 2027, situacion: 'DESCARTADO', buscar: '', page: 1, pageSize: 20 });
	});

	it('«Quitar filtros» limpia todo, vuelve a la página 1 y consulta sin esperar la pausa', () => {
		const listar = vi.fn(() => of(respuesta));
		const facade = crear({ listar });
		facade.buscar.set('zzz');
		facade.anio.set(2027);
		facade.situacion.set('PROMOVIDO');
		facade.setPage(4, 20);

		expect(facade.hasFilters()).toBe(true);
		facade.limpiarFiltros();

		expect(facade.hasFilters()).toBe(false);
		expect(listar).toHaveBeenLastCalledWith({ anio: null, situacion: null, buscar: '', page: 1, pageSize: 20 });
	});

	it('marca error cuando la lista falla y no conserva datos de otro filtro', () => {
		const listar = vi.fn().mockReturnValueOnce(of(respuesta)).mockReturnValueOnce(throwError(() => ({ status: 500 })));
		const facade = crear({ listar });

		facade.reload();
		facade.reload();

		expect(facade.error()).toBe(true);
		expect(facade.loading()).toBe(false);
	});

	describe('descartar y reabrir', () => {
		const detalle = {} as FichaDetalle;

		it('descarta y recarga la lista', async () => {
			const listar = vi.fn(() => of(respuesta));
			const descartar = vi.fn(() => of(detalle));
			const facade = crear({ listar, descartar });

			await facade.descartar(5);

			expect(descartar).toHaveBeenCalledWith(5);
			expect(listar).toHaveBeenCalledTimes(1);
			expect(facade.accionEn()).toBeNull();
			expect(facade.mensajeAccion()).toBeNull();
		});

		it('ante un error explica por código, libera la ficha y recarga igual (la fila puede ser vieja)', async () => {
			const listar = vi.fn(() => of(respuesta));
			const reabrir = vi.fn(() => throwError(() => ({ status: 400, error: { errorCode: 'FICHA_POSTULANTE_ES_ESTUDIANTE' } })));
			const facade = crear({ listar, reabrir });

			await facade.reabrir(5);

			expect(facade.mensajeAccion()).toContain('ya pertenece a un estudiante activo');
			expect(facade.accionEn()).toBeNull();
			expect(listar).toHaveBeenCalledTimes(1);
		});

		it('no admite una segunda acción mientras otra está en curso', async () => {
			const pendiente = new Subject<FichaDetalle>();
			const descartar = vi.fn(() => pendiente);
			const facade = crear({ listar: vi.fn(() => of(respuesta)), descartar });

			const primera = facade.descartar(5);
			expect(facade.accionEn()).toBe(5);
			await facade.descartar(6);

			expect(descartar).toHaveBeenCalledTimes(1);
			pendiente.next(detalle);
			pendiente.complete();
			await primera;
			expect(facade.accionEn()).toBeNull();
		});
	});
});
