import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { EstadoIntento, IntentoPago, IntentoPagoEstado } from '@data/models';
import { PASARELA_CHECKOUT, type PasarelaCheckout } from '../pasarela/pasarela-checkout';
import { MisPagosApiService } from './mis-pagos-api.service';
import { PagoEnLineaFacade } from './pago-en-linea.facade';

const INTENTO: IntentoPago = {
	intentoId: 7,
	estado: 'PENDIENTE',
	medio: 'TARJETA',
	monto: 200,
	moneda: 'PEN',
	cargoPasarelaId: 'chr_1',
	cargoIds: [1, 2],
};
const PEDIDO = { cargoIds: [1, 2], medio: 'TARJETA' as const, totalEsperado: 200 };

const estado = (e: EstadoIntento): IntentoPagoEstado => ({ ...INTENTO, estado: e });
const microtareas = () => vi.advanceTimersByTimeAsync(0);

describe('PagoEnLineaFacade', () => {
	let facade: PagoEnLineaFacade;
	let api: {
		iniciarIntento: ReturnType<typeof vi.fn>;
		consultarIntento: ReturnType<typeof vi.fn>;
		intentosEnCurso: ReturnType<typeof vi.fn>;
	};
	let pasarela: { iniciar: ReturnType<typeof vi.fn> };
	let refrescos: number;

	function crear(): void {
		TestBed.configureTestingModule({
			providers: [
				PagoEnLineaFacade,
				{ provide: MisPagosApiService, useValue: api },
				{ provide: PASARELA_CHECKOUT, useValue: pasarela as PasarelaCheckout },
			],
		});
		facade = TestBed.inject(PagoEnLineaFacade);
		facade.alRefrescarCuenta(() => refrescos++);
	}

	beforeEach(() => {
		vi.useFakeTimers();
		refrescos = 0;
		api = {
			iniciarIntento: vi.fn().mockReturnValue(of(INTENTO)),
			consultarIntento: vi.fn().mockReturnValue(of(estado('PENDIENTE'))),
			intentosEnCurso: vi.fn().mockReturnValue(of([])),
		};
		pasarela = { iniciar: vi.fn().mockResolvedValue('enviado') };
		TestBed.resetTestingModule();
	});

	afterEach(() => vi.useRealTimers());

	it('«enviado» del cliente nunca basta: sigue pendiente hasta que el BE diga APROBADO', async () => {
		crear();
		facade.iniciar(PEDIDO);
		await microtareas();

		expect(facade.fase()).toBe('pendiente');
		expect(refrescos).toBe(0);

		await vi.advanceTimersByTimeAsync(3_000);
		expect(facade.fase()).toBe('pendiente');

		api.consultarIntento.mockReturnValue(of(estado('APROBADO')));
		await vi.advanceTimersByTimeAsync(3_000);

		expect(facade.fase()).toBe('aprobado');
		expect(refrescos).toBe(1);
	});

	it('RECHAZADO y REVISION son estados finales y se deja de consultar', async () => {
		api.consultarIntento.mockReturnValue(of(estado('RECHAZADO')));
		crear();
		facade.iniciar(PEDIDO);
		await vi.advanceTimersByTimeAsync(3_000);
		expect(facade.fase()).toBe('rechazado');

		const llamadas = api.consultarIntento.mock.calls.length;
		await vi.advanceTimersByTimeAsync(60_000);
		expect(api.consultarIntento).toHaveBeenCalledTimes(llamadas);
	});

	it('la clave de idempotencia se reusa en el reintento de red y es nueva en «volver a intentar»', async () => {
		api.iniciarIntento.mockReturnValueOnce(throwError(() => ({ status: 0 })));
		crear();
		facade.iniciar(PEDIDO);
		await microtareas();
		expect(facade.fase()).toBe('errorRed');

		facade.reintentarInicio();
		await microtareas();

		const [primera, segunda] = api.iniciarIntento.mock.calls.map((c) => c[1] as string);
		expect(segunda).toBe(primera);

		api.consultarIntento.mockReturnValue(of(estado('RECHAZADO')));
		await vi.advanceTimersByTimeAsync(3_000);
		facade.volverAIntentar();
		facade.iniciar(PEDIDO);
		await microtareas();

		expect(api.iniciarIntento.mock.calls[2][1]).not.toBe(primera);
	});

	it('el 409 retoma el intento en curso en vez de crear otro', async () => {
		api.iniciarIntento.mockReturnValue(
			throwError(() => ({ status: 409, error: { errorCode: 'PAGO_INTENTO_EN_CURSO' } })),
		);
		api.intentosEnCurso.mockReturnValue(of([estado('PENDIENTE')]));
		crear();
		facade.iniciar(PEDIDO);
		await microtareas();

		expect(facade.fase()).toBe('pendiente');
		expect(facade.intento()?.intentoId).toBe(7);
		expect(facade.aviso()).toContain('en proceso');
		expect(pasarela.iniciar).not.toHaveBeenCalled();
	});

	it('FICHA_FIRMA_REQUERIDA vuelve a la selección con año y periodo, sin reintentar ni aviso genérico (INV-PG29)', async () => {
		api.iniciarIntento.mockReturnValue(
			throwError(() => ({
				status: 400,
				error: {
					errorCode: 'FICHA_FIRMA_REQUERIDA',
					data: { faltantes: [{ anio: 2027, periodo: 'REGULAR', fichaId: 9, estudiante: 'Ana' }] },
				},
			})),
		);
		crear();
		facade.iniciar(PEDIDO);
		await microtareas();

		expect(facade.fase()).toBe('seleccion');
		expect(facade.faltantesFicha()).toEqual([{ anio: 2027, periodo: 'REGULAR' }]);
		expect(facade.aviso()).toBeNull();
		expect(api.iniciarIntento).toHaveBeenCalledTimes(1);
		expect(pasarela.iniciar).not.toHaveBeenCalled();

		// Tras el aviso, pagar vuelve a estar disponible: es otro intento, con otra clave y sin el aviso anterior.
		api.iniciarIntento.mockReturnValue(of(INTENTO));
		facade.iniciar(PEDIDO);
		await microtareas();
		expect(facade.faltantesFicha()).toBeNull();
		expect(api.iniciarIntento.mock.calls[1][1]).not.toBe(api.iniciarIntento.mock.calls[0][1]);
	});

	it('si el servidor calcula otro total, no se cobra hasta que la persona confirme', async () => {
		api.iniciarIntento.mockReturnValue(of({ ...INTENTO, monto: 250 }));
		crear();
		facade.iniciar(PEDIDO);
		await microtareas();

		expect(facade.fase()).toBe('confirmarTotal');
		expect(facade.totalDelServidor()).toBe(250);
		expect(pasarela.iniciar).not.toHaveBeenCalled();

		facade.confirmarTotal();
		await microtareas();
		expect(pasarela.iniciar).toHaveBeenCalledTimes(1);
		expect(facade.fase()).toBe('pendiente');
	});

	it('cuotas cambiadas: vuelve a selección, avisa y pide recargar la cuenta', async () => {
		api.iniciarIntento.mockReturnValue(
			throwError(() => ({ status: 409, error: { errorCode: 'PAGO_INTENTO_CUOTA_SALTADA' } })),
		);
		crear();
		facade.iniciar(PEDIDO);
		await microtareas();

		expect(facade.fase()).toBe('seleccion');
		expect(facade.aviso()).toBe('Tus cuotas cambiaron. Revisa y elige de nuevo.');
		expect(refrescos).toBe(1);
	});

	it('el polling pasa de 3 s a 10 s a los 2 min y se detiene a los 10 min', async () => {
		crear();
		facade.iniciar(PEDIDO);
		await microtareas();

		await vi.advanceTimersByTimeAsync(2 * 60_000);
		const alDosMin = api.consultarIntento.mock.calls.length;
		expect(alDosMin).toBeGreaterThanOrEqual(39);

		await vi.advanceTimersByTimeAsync(10_000);
		expect(api.consultarIntento.mock.calls.length - alDosMin).toBe(1);

		await vi.advanceTimersByTimeAsync(8 * 60_000);
		expect(facade.detenido()).toBe(true);
		const final = api.consultarIntento.mock.calls.length;
		await vi.advanceTimersByTimeAsync(60_000);
		expect(api.consultarIntento).toHaveBeenCalledTimes(final);
	});

	it('el polling se detiene al destruir', async () => {
		crear();
		facade.iniciar(PEDIDO);
		await microtareas();
		TestBed.resetTestingModule();

		await vi.advanceTimersByTimeAsync(30_000);
		expect(api.consultarIntento).not.toHaveBeenCalled();
	});

	it('cancelar en la pasarela vuelve a selección sin marcar nada como pagado', async () => {
		pasarela.iniciar.mockResolvedValue('cancelado');
		crear();
		facade.iniciar(PEDIDO);
		await microtareas();

		expect(facade.fase()).toBe('seleccion');
		expect(facade.aviso()).toContain('Cancelaste');
		expect(api.consultarIntento).not.toHaveBeenCalled();
	});
});
