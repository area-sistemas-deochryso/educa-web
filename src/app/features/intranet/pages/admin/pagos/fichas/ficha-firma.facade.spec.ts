import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { FichaDetalle, FichaFirmaDatos } from '@data/models';
import { FichasApiService } from '../services/fichas-api.service';
import { FichaFirmaFacade } from './ficha-firma.facade';

const ficha = { id: 9, situacion: 'EN_PROCESO', firmaEstado: 'PENDIENTE' } as FichaDetalle;

function firma(parcial: Partial<FichaFirmaDatos> = {}): FichaFirmaDatos {
	return {
		fichaId: 9,
		estado: 'PENDIENTE',
		textoAceptado: 'Acepto',
		textoProvisional: true,
		version: 'v1',
		firmantes: [{ rol: 'MADRE', nombreCompleto: 'Pérez, Ana', documentoTipo: 'DNI', documentoNumero: '2', firmada: false }],
		faltaSede: false,
		rowVersion: 'AAA=',
		firmas: [],
		...parcial,
	};
}

const PNG = new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' });

function crear(api: Partial<Record<keyof FichasApiService, unknown>>) {
	TestBed.configureTestingModule({ providers: [FichaFirmaFacade, { provide: FichasApiService, useValue: api }] });
	return TestBed.inject(FichaFirmaFacade);
}

describe('FichaFirmaFacade', () => {
	beforeEach(() => {
		vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:firma-1');
		vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
	});
	afterEach(() => vi.restoreAllMocks());

	it('carga ficha y firma y preselecciona al único firmante', async () => {
		const facade = crear({ detalle: () => of(ficha), firma: () => of(firma()) });
		await facade.cargar(9);
		expect(facade.cargando()).toBe(false);
		expect(facade.firmante()).toBe('MADRE');
		expect(facade.motivo()).toBeNull();
	});

	it('con varios firmantes no preselecciona: la persona elige', async () => {
		const dos = firma({ firmantes: [...firma().firmantes, { rol: 'PADRE', nombreCompleto: 'Rojas, Juan', documentoTipo: null, documentoNumero: null, firmada: false }] });
		const facade = crear({ detalle: () => of(ficha), firma: () => of(dos) });
		await facade.cargar(9);
		expect(facade.firmante()).toBeNull();
	});

	it('un error de carga deja un mensaje y no registra nada de la ficha', async () => {
		const facade = crear({ detalle: () => throwError(() => ({ status: 500 })), firma: () => of(firma()) });
		await facade.cargar(9);
		expect(facade.errorCarga()).toContain('No se pudo cargar');
		expect(facade.cargando()).toBe(false);
	});

	it('firma con la versión leída, deja confirmación y actualiza la etiqueta de la ficha', async () => {
		const firmar = vi.fn(() => of(firma({ estado: 'FIRMADA', version: 'v2' })));
		const facade = crear({ detalle: () => of(ficha), firma: () => of(firma()), firmar });
		await facade.cargar(9);
		facade.setHayTrazo(true);

		const r = await facade.firmar(PNG);

		expect(r.tipo).toBe('firmada');
		expect(firmar).toHaveBeenCalledWith(9, PNG, 'MADRE', 'v1');
		expect(facade.firmada()).toBe(true);
		expect(facade.hayTrazo()).toBe(false);
		expect(facade.ficha()?.firmaEstado).toBe('FIRMADA');
	});

	it('tras firmar como uno queda lista para firmar como el otro, sin recargar a mano', async () => {
		const padre = { rol: 'PADRE', nombreCompleto: 'Rojas, Juan', documentoTipo: null, documentoNumero: null } as const;
		const madre = { rol: 'MADRE', nombreCompleto: 'Pérez, Ana', documentoTipo: null, documentoNumero: null } as const;
		const antes = firma({ firmantes: [{ ...padre, firmada: false }, { ...madre, firmada: false }] });
		const despues = firma({ estado: 'FIRMADA', version: 'v2', firmantes: [{ ...padre, firmada: true }, { ...madre, firmada: false }] });
		const firmar = vi.fn(() => of(despues));
		const facade = crear({ detalle: () => of(ficha), firma: () => of(antes), firmar });
		await facade.cargar(9);
		facade.elegirFirmante('PADRE');
		facade.setHayTrazo(true);

		await facade.firmar(PNG);

		expect(facade.firma()?.firmantes.map((f) => f.firmada)).toEqual([true, false]);
		expect(facade.firmante()).toBe('MADRE');
		expect(facade.ficha()?.firmaEstado).toBe('FIRMADA');
	});

	it('si ya firmaron todos, conserva a quien estaba elegido para «firmar de nuevo»', async () => {
		const madre = { rol: 'MADRE', nombreCompleto: 'Pérez, Ana', documentoTipo: null, documentoNumero: null, firmada: true } as const;
		const firmar = vi.fn(() => of(firma({ estado: 'FIRMADA', firmantes: [madre] })));
		const facade = crear({ detalle: () => of(ficha), firma: () => of(firma()), firmar });
		await facade.cargar(9);
		facade.setHayTrazo(true);

		await facade.firmar(PNG);

		expect(facade.firmante()).toBe('MADRE');
	});

	it('un segundo envío mientras uno está en curso no llama al servidor', async () => {
		const firmar = vi.fn();
		const facade = crear({ detalle: () => of(ficha), firma: () => of(firma()), firmar });
		await facade.cargar(9);
		facade.enviando.set(true);
		const r = await facade.firmar(PNG);
		expect(r.tipo).toBe('error');
		expect(firmar).not.toHaveBeenCalled();
	});

	it('409 FICHA_FIRMA_DATOS_CAMBIARON recarga, descarta el trazo y avisa', async () => {
		const detalle = vi.fn(() => of(ficha));
		const firmaApi = vi.fn().mockReturnValueOnce(of(firma())).mockReturnValueOnce(of(firma({ version: 'v9' })));
		const firmar = vi.fn(() => throwError(() => ({ status: 409, error: { errorCode: 'FICHA_FIRMA_DATOS_CAMBIARON' } })));
		const facade = crear({ detalle, firma: firmaApi, firmar });
		await facade.cargar(9);
		facade.setHayTrazo(true);

		const r = await facade.firmar(PNG);

		expect(r.tipo).toBe('recargada');
		expect(firmaApi).toHaveBeenCalledTimes(2);
		expect(facade.firma()?.version).toBe('v9');
		expect(facade.hayTrazo()).toBe(false);
		expect(facade.recargadaPorCambio()).toBe(true);
		expect(facade.errorFirma()).toContain('cambiaron');
	});

	it('un 400 no recarga ni reintenta y deja el trazo para corregir', async () => {
		const firmar = vi.fn(() => throwError(() => ({ status: 400, error: { errorCode: 'FICHA_FIRMA_IMAGEN_INVALIDA' } })));
		const firmaApi = vi.fn(() => of(firma()));
		const facade = crear({ detalle: () => of(ficha), firma: firmaApi, firmar });
		await facade.cargar(9);
		facade.setHayTrazo(true);

		const r = await facade.firmar(PNG);

		expect(r.tipo).toBe('error');
		expect(firmar).toHaveBeenCalledTimes(1);
		expect(firmaApi).toHaveBeenCalledTimes(1);
		expect(facade.hayTrazo()).toBe(true);
		expect(facade.errorFirma()).toContain('imagen válida');
		expect(facade.enviando()).toBe(false);
	});

	it('no se puede confirmar con la ficha sin sede ni sin firmantes', async () => {
		const facade = crear({ detalle: () => of(ficha), firma: () => of(firma({ faltaSede: true })) });
		await facade.cargar(9);
		facade.setHayTrazo(true);
		expect(facade.motivo()).toBe('sede');
		expect(facade.puedeConfirmar()).toBe(false);
	});

	it('ver una firma crea el object URL del blob y cerrar la vista lo revoca', async () => {
		const facade = crear({
			detalle: () => of(ficha),
			firma: () => of(firma()),
			firmaCongelada: () => of({ firma: {}, textoAceptado: 'Acepto', foto: { datos: null, sede: 'Central', grado: 'Primero' } }),
			firmaImagen: () => of(PNG),
		});
		await facade.cargar(9);

		await facade.ver(4);
		expect(facade.imagenUrl()).toBe('blob:firma-1');
		expect(facade.congelada()?.foto.sede).toBe('Central');

		facade.cerrarVista();
		expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:firma-1');
		expect(facade.imagenUrl()).toBeNull();
		expect(facade.verId()).toBeNull();
	});

	it('cambiar de firma revoca la URL anterior', async () => {
		const facade = crear({
			detalle: () => of(ficha),
			firma: () => of(firma()),
			firmaCongelada: () => of({ firma: {}, textoAceptado: '', foto: { datos: null, sede: null, grado: null } }),
			firmaImagen: () => of(PNG),
		});
		await facade.cargar(9);
		await facade.ver(4);
		await facade.ver(5);
		expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1);
	});

	it('un 404 al ver una firma deja mensaje y ninguna imagen', async () => {
		const facade = crear({
			detalle: () => of(ficha),
			firma: () => of(firma()),
			firmaCongelada: () => throwError(() => ({ status: 404, error: { errorCode: 'FICHA_FIRMA_NO_ENCONTRADA' } })),
			firmaImagen: () => of(PNG),
		});
		await facade.cargar(9);
		await facade.ver(4);
		expect(facade.errorCongelada()).toContain('ya no existe');
		expect(facade.imagenUrl()).toBeNull();
	});
});
