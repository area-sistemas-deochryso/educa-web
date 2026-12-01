import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CargosSinMatricula, MatriculadosSinCargo } from '@data/models';
import { PagosApiService } from '../services/pagos-api.service';
import { ConsistenciaFacade } from './consistencia.facade';

const sinCargo: MatriculadosSinCargo = {
	anio: 2027,
	total: 1,
	salones: [{ salonId: 3, nombre: '5TO PRIMARIA B' }],
	filas: {
		data: [{ estudianteId: 280, estudiante: 'Pérez, Ana', salonId: 3, salon: '5TO PRIMARIA B' }],
		total: 1,
		page: 1,
		pageSize: 20,
	},
};

const sinMatricula: CargosSinMatricula = {
	anio: 2027,
	alumnos: 1,
	cargos: 2,
	filas: {
		data: [{ estudianteId: 9, estudiante: 'Ruiz, Luis', cargos: 2, detalle: [] }],
		total: 1,
		page: 1,
		pageSize: 20,
	},
};

function crear(api: Partial<Record<keyof PagosApiService, () => unknown>>) {
	TestBed.configureTestingModule({
		providers: [ConsistenciaFacade, { provide: PagosApiService, useValue: api }],
	});
	return TestBed.inject(ConsistenciaFacade);
}

describe('ConsistenciaFacade', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('arranca en «matriculados sin cargo», carga la primera página y toma los salones del servidor', () => {
		const matriculadosSinCargo = vi.fn(() => of(sinCargo));
		const facade = crear({ matriculadosSinCargo });

		facade.reload();

		expect(matriculadosSinCargo).toHaveBeenCalledWith({ buscar: '', salonId: null, page: 1, pageSize: 20 });
		expect(facade.total()).toBe(1);
		expect(facade.anio()).toBe(2027);
		expect(facade.salones()).toEqual(sinCargo.salones);
	});

	it('«cargos sin matrícula» no manda salón aunque haya uno elegido, y vuelve a la página 1', () => {
		const matriculadosSinCargo = vi.fn(() => of(sinCargo));
		const cargosSinMatricula = vi.fn(() => of(sinMatricula));
		const facade = crear({ matriculadosSinCargo, cargosSinMatricula });
		facade.setSalon(3);
		facade.setPage(2, 20);

		facade.setVista('sin-matricula');

		expect(cargosSinMatricula).toHaveBeenCalledWith({ buscar: '', salonId: null, page: 1, pageSize: 20 });
		expect(facade.page()).toBe(1);
		expect(facade.total()).toBe(1);
		expect(facade.filasSinMatricula()).toHaveLength(1);
	});

	it('el salón elegido no cuenta como filtro activo en «cargos sin matrícula»', () => {
		const facade = crear({
			matriculadosSinCargo: () => of(sinCargo),
			cargosSinMatricula: () => of(sinMatricula),
		});
		facade.setSalon(3);
		expect(facade.hasFilters()).toBe(true);

		facade.setVista('sin-matricula');

		expect(facade.hasFilters()).toBe(false);
	});

	it('una sola consulta por pausa de escritura y vuelve a la página 1', () => {
		const matriculadosSinCargo = vi.fn(() => of(sinCargo));
		const facade = crear({ matriculadosSinCargo });
		facade.setPage(3, 20);
		matriculadosSinCargo.mockClear();

		facade.onSearchInput('p');
		facade.onSearchInput('pe');
		facade.onSearchInput('pere');
		vi.advanceTimersByTime(300);

		expect(matriculadosSinCargo).toHaveBeenCalledTimes(1);
		expect(matriculadosSinCargo).toHaveBeenCalledWith({ buscar: 'pere', salonId: null, page: 1, pageSize: 20 });
	});

	it('marca error si la consulta falla y no reintenta', () => {
		const matriculadosSinCargo = vi.fn(() => throwError(() => new Error('500')));
		const facade = crear({ matriculadosSinCargo });

		facade.reload();

		expect(facade.error()).toBe(true);
		expect(facade.loading()).toBe(false);
		expect(matriculadosSinCargo).toHaveBeenCalledTimes(1);
	});

	it('«Quitar filtros» limpia búsqueda y salón, vuelve a la página 1 y consulta sin esperar la pausa', () => {
		const matriculadosSinCargo = vi.fn(() => of(sinCargo));
		const facade = crear({ matriculadosSinCargo });
		facade.setSalon(3);
		facade.buscar.set('zzz');
		facade.setPage(2, 20);
		matriculadosSinCargo.mockClear();

		facade.limpiarFiltros();

		expect(matriculadosSinCargo).toHaveBeenCalledWith({ buscar: '', salonId: null, page: 1, pageSize: 20 });
		expect(facade.hasFilters()).toBe(false);
	});

	it('tras «Quitar filtros» se puede volver a escribir lo mismo y consulta de nuevo', () => {
		const matriculadosSinCargo = vi.fn(() => of(sinCargo));
		const facade = crear({ matriculadosSinCargo });
		facade.onSearchInput('zzz');
		vi.advanceTimersByTime(300);
		facade.limpiarFiltros();
		matriculadosSinCargo.mockClear();

		facade.onSearchInput('zzz');
		vi.advanceTimersByTime(300);

		expect(matriculadosSinCargo).toHaveBeenCalledWith({ buscar: 'zzz', salonId: null, page: 1, pageSize: 20 });
	});

	it('escribir lo que ya se consultó no repite la consulta', () => {
		const matriculadosSinCargo = vi.fn(() => of(sinCargo));
		const facade = crear({ matriculadosSinCargo });
		facade.onSearchInput('pere');
		vi.advanceTimersByTime(300);
		matriculadosSinCargo.mockClear();

		facade.onSearchInput('pere');
		vi.advanceTimersByTime(300);

		expect(matriculadosSinCargo).not.toHaveBeenCalled();
	});

	it('al cambiar de lista se vacía la de destino antes de pedirla: no quedan filas de otro filtro', () => {
		const respuesta = new Subject<CargosSinMatricula>();
		const cargosSinMatricula = vi.fn().mockReturnValueOnce(of(sinMatricula)).mockReturnValueOnce(respuesta);
		const facade = crear({ matriculadosSinCargo: () => of(sinCargo), cargosSinMatricula });
		facade.setVista('sin-matricula');
		facade.setVista('sin-cargo');
		expect(facade.sinMatricula()).not.toBeNull();

		facade.setVista('sin-matricula');

		expect(facade.cargada()).toBeNull();
		expect(facade.loading()).toBe(true);
		respuesta.next(sinMatricula);
		expect(facade.cargada()).toEqual(sinMatricula);
	});

	it('los totales: «sin cargo» uno solo; «sin matrícula» alumnos y cargos; con error, ninguno', () => {
		const matriculadosSinCargo = vi.fn().mockReturnValueOnce(of(sinCargo)).mockReturnValueOnce(throwError(() => new Error('500')));
		const facade = crear({ matriculadosSinCargo, cargosSinMatricula: () => of(sinMatricula) });
		facade.reload();
		expect(facade.totales()).toEqual([{ etiqueta: 'Alumnos sin cargo', valor: 1 }]);

		facade.setVista('sin-matricula');
		expect(facade.totales()).toEqual([
			{ etiqueta: 'Alumnos', valor: 1 },
			{ etiqueta: 'Cargos', valor: 2 },
		]);

		facade.setVista('sin-cargo');
		expect(facade.error()).toBe(true);
		expect(facade.totales()).toBeNull();
	});

	describe('Descargar lista (A5b-P07)', () => {
		const archivo = { blob: new Blob(), fileName: 'lista.xlsx' };

		beforeEach(() => {
			URL.createObjectURL = vi.fn(() => 'blob:x');
			URL.revokeObjectURL = vi.fn();
		});

		it('manda los filtros vigentes, sin página, y el salón solo en «sin cargo»', () => {
			const matriculadosSinCargoExcel = vi.fn(() => of(archivo));
			const cargosSinMatriculaExcel = vi.fn(() => of(archivo));
			const facade = crear({
				matriculadosSinCargo: () => of(sinCargo),
				cargosSinMatricula: () => of(sinMatricula),
				matriculadosSinCargoExcel,
				cargosSinMatriculaExcel,
			});
			facade.setSalon(3);

			facade.exportExcel();
			facade.setVista('sin-matricula');
			facade.exportExcel();

			expect(matriculadosSinCargoExcel).toHaveBeenCalledWith({ buscar: '', salonId: 3 });
			expect(cargosSinMatriculaExcel).toHaveBeenCalledWith({ buscar: '' });
		});

		it('no repite la descarga en curso; si falla lo dice y cambiar el filtro quita el aviso', () => {
			const respuesta$ = new Subject<typeof archivo>();
			const matriculadosSinCargoExcel = vi.fn(() => respuesta$);
			const facade = crear({ matriculadosSinCargo: () => of(sinCargo), matriculadosSinCargoExcel });

			facade.exportExcel();
			facade.exportExcel();
			expect(matriculadosSinCargoExcel).toHaveBeenCalledTimes(1);
			expect(facade.exporting()).toBe(true);

			respuesta$.error(new Error('429'));
			expect(facade.exporting()).toBe(false);
			expect(facade.exportError()).toBe(true);

			facade.setSalon(3);
			expect(facade.exportError()).toBe(false);
		});
	});
});
