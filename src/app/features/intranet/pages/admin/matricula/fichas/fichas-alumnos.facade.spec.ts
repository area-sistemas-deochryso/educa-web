import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { FichaAlumnosLista, FichaDetalle } from '@data/models';
import { GradosService } from '@features/intranet/pages/admin/cursos/services';
import { FichasApiService } from '../services/fichas-api.service';
import { FichasAlumnosFacade } from './fichas-alumnos.facade';

const respuesta: FichaAlumnosLista = {
	data: [
		{ estudianteId: 31, nombreCompleto: 'Rojas Pérez, Lucía', grado: 'Primero', sede: 'Central', fichaId: null, firmaEstado: null },
		{ estudianteId: 32, nombreCompleto: 'Díaz Soto, Mario', grado: 'Segundo', sede: 'Central', fichaId: 9, firmaEstado: 'PENDIENTE' },
	],
	total: 2,
	page: 1,
	pageSize: 20,
};

const anioSiguiente = new Date().getFullYear() + 1;

function crear(api: Partial<Record<keyof FichasApiService, unknown>>) {
	TestBed.configureTestingModule({
		providers: [
			FichasAlumnosFacade,
			{ provide: FichasApiService, useValue: api },
			{ provide: GradosService, useValue: { getGrados: () => of([{ id: 1, nombre: 'Primero' }]) } },
		],
	});
	return TestBed.inject(FichasAlumnosFacade);
}

describe('FichasAlumnosFacade', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('carga la primera página con el año siguiente y el periodo regular', () => {
		const alumnos = vi.fn(() => of(respuesta));
		const facade = crear({ alumnos });

		facade.reload();

		expect(alumnos).toHaveBeenCalledWith({
			anio: anioSiguiente,
			periodo: 'REGULAR',
			estado: null,
			sedeId: null,
			gradoId: null,
			buscar: '',
			page: 1,
			pageSize: 20,
		});
		expect(facade.total()).toBe(2);
		expect(facade.error()).toBe(false);
	});

	it('cambiar de periodo o de filtro vuelve a la página 1', () => {
		const alumnos = vi.fn(() => of(respuesta));
		const facade = crear({ alumnos });
		facade.setPage(3, 20);
		alumnos.mockClear();

		facade.setPeriodo('VERANO');

		expect(alumnos).toHaveBeenLastCalledWith(expect.objectContaining({ periodo: 'VERANO', page: 1 }));

		facade.setPage(2, 20);
		facade.setEstado('PENDIENTE');

		expect(alumnos).toHaveBeenLastCalledWith(expect.objectContaining({ estado: 'PENDIENTE', page: 1 }));
	});

	it('una sola consulta por pausa de escritura', () => {
		const alumnos = vi.fn(() => of(respuesta));
		const facade = crear({ alumnos });
		facade.reload();
		alumnos.mockClear();

		facade.onSearchInput('r');
		facade.onSearchInput('ro');
		facade.onSearchInput('roj');
		vi.advanceTimersByTime(1000);

		expect(alumnos).toHaveBeenCalledTimes(1);
		expect(alumnos).toHaveBeenCalledWith(expect.objectContaining({ buscar: 'roj' }));
	});

	it('quitar filtros conserva el año y el periodo', () => {
		const alumnos = vi.fn(() => of(respuesta));
		const facade = crear({ alumnos });
		facade.setPeriodo('VERANO');
		facade.setEstado('SIN_FICHA');
		facade.setSede(2);

		facade.limpiarFiltros();

		expect(facade.hasFilters()).toBe(false);
		expect(alumnos).toHaveBeenLastCalledWith(
			expect.objectContaining({ anio: anioSiguiente, periodo: 'VERANO', estado: null, sedeId: null, gradoId: null }),
		);
	});

	it('un error de red deja el aviso de error y no datos viejos como nuevos', () => {
		const facade = crear({ alumnos: () => throwError(() => ({ status: 500 })) });

		facade.reload();

		expect(facade.error()).toBe(true);
		expect(facade.loading()).toBe(false);
	});

	it('carga sedes y grados para los filtros; si las sedes no cargan, la lista sigue', () => {
		const facade = crear({ sedes: () => throwError(() => ({ status: 403 })) });

		facade.cargarOpciones();

		expect(facade.sedes()).toEqual([]);
		expect(facade.grados()).toEqual([{ id: 1, nombre: 'Primero' }]);
	});

	describe('abrir la ficha de un alumno', () => {
		const ficha = { id: 77 } as FichaDetalle;

		it('pide la ficha del año y periodo elegidos y devuelve su id', async () => {
			const abrirDeAlumno = vi.fn(() => of(ficha));
			const facade = crear({ abrirDeAlumno });
			facade.setPeriodo('VERANO');

			const id = await facade.abrir(31);

			expect(abrirDeAlumno).toHaveBeenCalledWith(31, anioSiguiente, 'VERANO');
			expect(id).toBe(77);
			expect(facade.abriendoEn()).toBeNull();
		});

		it('si falla, no navega, dice el motivo y recarga la lista', async () => {
			const alumnos = vi.fn(() => of(respuesta));
			const facade = crear({
				alumnos,
				abrirDeAlumno: () => throwError(() => ({ status: 400, error: { errorCode: 'FICHA_ESTUDIANTE_INACTIVO' } })),
			});
			facade.reload();
			alumnos.mockClear();

			const id = await facade.abrir(31);

			expect(id).toBeNull();
			expect(facade.mensajeAccion()).toContain('inactivo');
			expect(alumnos).toHaveBeenCalledTimes(1);
			expect(facade.abriendoEn()).toBeNull();
		});

		it('un segundo clic mientras abre no lanza otra llamada', async () => {
			const respuestaAbrir = new Subject<FichaDetalle>();
			const abrirDeAlumno = vi.fn(() => respuestaAbrir);
			const facade = crear({ abrirDeAlumno });

			const primera = facade.abrir(31);
			const segunda = await facade.abrir(32);
			respuestaAbrir.next(ficha);

			expect(segunda).toBeNull();
			expect(abrirDeAlumno).toHaveBeenCalledTimes(1);
			expect(await primera).toBe(77);
		});
	});
});
