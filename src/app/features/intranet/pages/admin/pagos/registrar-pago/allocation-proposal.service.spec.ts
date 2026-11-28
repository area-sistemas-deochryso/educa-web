import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { RepartoAplicacion, RepartoPropuesto } from '@data/models';
import { PagosApiService } from '../services/pagos-api.service';
import { AllocationProposalService } from './allocation-proposal.service';
import { ALLOCATION_DEBOUNCE_MS, type AllocationInput } from './allocation.logic';

const aplicacion = (montoBase: number): RepartoAplicacion => ({
	cargoId: 1,
	estudianteId: 280,
	estudiante: 'Pérez, Ana',
	concepto: 'Pensión',
	cuota: 'Septiembre',
	vencimiento: '2026-09-30T00:00:00',
	montoBase,
	montoRecargo: 0,
});

/** El servidor reparte todo el monto pedido en un solo cargo. */
const propuestaDe = (monto: number, sobrante = 0): RepartoPropuesto => ({ aplicaciones: [aplicacion(monto)], sobrante });

const entrada = (soles: number, paymentDate = '2026-11-27', studentIds: number[] = [280, 281]): AllocationInput => ({
	amountCents: Math.round(soles * 100),
	paymentDate,
	studentIds,
});

/** Con `of(...)`: la respuesta llega en el mismo instante en que sale el pedido. */
function crearConRespuestaInmediata() {
	const proponerReparto = vi.fn((monto: number, _fecha: string, _ids: number[]) => of(propuestaDe(monto)));
	TestBed.configureTestingModule({
		providers: [AllocationProposalService, { provide: PagosApiService, useValue: { proponerReparto } }],
	});
	return { propuesta: TestBed.inject(AllocationProposalService), proponerReparto };
}

/** Cada pedido queda en vuelo hasta que el test lo responde, por orden de llamada. */
function crearConRespuestasPendientes() {
	const respuestas: Subject<RepartoPropuesto>[] = [];
	const proponerReparto = vi.fn((_monto: number, _fecha: string, _ids: number[]) => {
		const respuesta = new Subject<RepartoPropuesto>();
		respuestas.push(respuesta);
		return respuesta.asObservable();
	});
	TestBed.configureTestingModule({
		providers: [AllocationProposalService, { provide: PagosApiService, useValue: { proponerReparto } }],
	});
	const responder = (llamada: number, propuesta: RepartoPropuesto) => {
		respuestas[llamada].next(propuesta);
		respuestas[llamada].complete();
	};
	const fallar = (llamada: number) => respuestas[llamada].error({ status: 429 });
	/** Si el pedido sigue escuchando su respuesta: `false` = se canceló en vuelo (el HTTP se aborta). */
	const enVuelo = (llamada: number) => respuestas[llamada].observed;
	return { propuesta: TestBed.inject(AllocationProposalService), proponerReparto, responder, fallar, enVuelo };
}

const montoEnPantalla = (propuesta: AllocationProposalService) => propuesta.applications().map((a) => a.montoBase);

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('AllocationProposalService — espera a que se deje de escribir (T03)', () => {
	it('un pedido `auto` sale a los 600 ms y no antes, con el monto en soles y los alumnos en el orden dado', () => {
		const { propuesta, proponerReparto } = crearConRespuestaInmediata();

		expect(propuesta.request(entrada(150.5, '2026-11-27', [281, 280]), 'auto')).toBe(true);
		expect(propuesta.pending()).toBe(true);
		vi.advanceTimersByTime(ALLOCATION_DEBOUNCE_MS - 1);
		expect(proponerReparto).not.toHaveBeenCalled();

		vi.advanceTimersByTime(1);
		expect(proponerReparto).toHaveBeenCalledTimes(1);
		expect(proponerReparto).toHaveBeenCalledWith(150.5, '2026-11-27', [281, 280]);
		expect(propuesta.pending()).toBe(false);
		expect(montoEnPantalla(propuesta)).toEqual([150.5]);
		expect(propuesta.applied()?.input).toEqual(entrada(150.5, '2026-11-27', [281, 280]));
	});

	it('teclear «1», «15» y «150» con pausas cortas hace un solo pedido, con el último monto', () => {
		const { propuesta, proponerReparto } = crearConRespuestaInmediata();

		propuesta.request(entrada(1), 'auto');
		vi.advanceTimersByTime(300);
		propuesta.request(entrada(15), 'auto');
		vi.advanceTimersByTime(300);
		propuesta.request(entrada(150), 'auto');
		vi.advanceTimersByTime(ALLOCATION_DEBOUNCE_MS - 1);
		expect(proponerReparto).not.toHaveBeenCalled();

		vi.advanceTimersByTime(1);
		expect(proponerReparto).toHaveBeenCalledTimes(1);
		expect(proponerReparto).toHaveBeenCalledWith(150, '2026-11-27', [280, 281]);
	});

	it('`now` no espera: pide y aplica en el acto', () => {
		const { propuesta, proponerReparto } = crearConRespuestaInmediata();

		propuesta.request(entrada(150), 'now');

		expect(proponerReparto).toHaveBeenCalledTimes(1);
		expect(montoEnPantalla(propuesta)).toEqual([150]);
		expect(propuesta.pending()).toBe(false);
	});

	it('`now` con el mismo pedido esperando lo adelanta: sale en el acto y una sola vez', () => {
		const { propuesta, proponerReparto } = crearConRespuestaInmediata();
		propuesta.request(entrada(150), 'auto');

		expect(propuesta.request(entrada(150), 'now')).toBe(true);
		expect(proponerReparto).toHaveBeenCalledTimes(1);

		vi.advanceTimersByTime(ALLOCATION_DEBOUNCE_MS * 2);
		expect(proponerReparto).toHaveBeenCalledTimes(1);
	});

	it('`auto` o `now` con el mismo pedido ya en vuelo no lo repiten', () => {
		const { propuesta, proponerReparto } = crearConRespuestasPendientes();
		propuesta.request(entrada(150), 'now');

		expect(propuesta.request(entrada(150), 'auto')).toBe(false);
		expect(propuesta.request(entrada(150), 'now')).toBe(false);
		vi.advanceTimersByTime(ALLOCATION_DEBOUNCE_MS);

		expect(proponerReparto).toHaveBeenCalledTimes(1);
		expect(propuesta.pending()).toBe(true);
	});

	it('no repite el pedido del reparto en pantalla; `forced` sí lo pide de nuevo', () => {
		const { propuesta, proponerReparto } = crearConRespuestaInmediata();
		propuesta.request(entrada(150), 'now');

		expect(propuesta.request(entrada(150), 'auto')).toBe(false);
		expect(propuesta.request(entrada(150), 'now')).toBe(false);
		vi.advanceTimersByTime(ALLOCATION_DEBOUNCE_MS);
		expect(proponerReparto).toHaveBeenCalledTimes(1);

		expect(propuesta.request(entrada(150), 'forced')).toBe(true);
		expect(proponerReparto).toHaveBeenCalledTimes(2);
	});
});

describe('AllocationProposalService — una respuesta vieja nunca pisa a la nueva (T01)', () => {
	it('con la primera respuesta demorada, solo se aplica la del pedido nuevo', () => {
		const { propuesta, responder, enVuelo } = crearConRespuestasPendientes();
		propuesta.request(entrada(100), 'now');
		propuesta.request(entrada(200), 'now');
		expect(enVuelo(0)).toBe(false);

		responder(1, propuestaDe(200));
		responder(0, propuestaDe(100));

		expect(montoEnPantalla(propuesta)).toEqual([200]);
		expect(propuesta.applied()?.input.amountCents).toBe(20000);
	});

	it('el pedido nuevo cancela el que estaba en vuelo desde que empieza a esperar, no al terminar la espera', () => {
		const { propuesta, proponerReparto, responder, enVuelo } = crearConRespuestasPendientes();
		propuesta.request(entrada(50), 'now');
		responder(0, propuestaDe(50));
		propuesta.request(entrada(100), 'now');
		propuesta.request(entrada(200), 'auto');
		expect(enVuelo(1)).toBe(false);

		responder(1, propuestaDe(100));
		expect(montoEnPantalla(propuesta)).toEqual([50]);
		expect(propuesta.pending()).toBe(true);

		vi.advanceTimersByTime(ALLOCATION_DEBOUNCE_MS);
		expect(proponerReparto).toHaveBeenCalledTimes(3);
		responder(2, propuestaDe(200));
		expect(montoEnPantalla(propuesta)).toEqual([200]);
	});

	it('volver a la entrada del reparto en pantalla cancela lo que se esperaba para otra', () => {
		const { propuesta, proponerReparto, responder } = crearConRespuestasPendientes();
		propuesta.request(entrada(100), 'now');
		responder(0, propuestaDe(100));
		propuesta.request(entrada(1000), 'now');
		propuesta.request(entrada(500), 'auto');

		expect(propuesta.request(entrada(100), 'auto')).toBe(false);
		expect(propuesta.pending()).toBe(false);
		responder(1, propuestaDe(1000));
		vi.advanceTimersByTime(ALLOCATION_DEBOUNCE_MS);

		expect(proponerReparto).toHaveBeenCalledTimes(2);
		expect(montoEnPantalla(propuesta)).toEqual([100]);
	});

	it('`cancel` corta la espera y la respuesta en vuelo, sin tocar el reparto en pantalla', () => {
		const { propuesta, proponerReparto, responder, enVuelo } = crearConRespuestasPendientes();
		propuesta.request(entrada(100), 'now');
		responder(0, propuestaDe(100));
		propuesta.request(entrada(200), 'now');

		propuesta.cancel();
		expect(enVuelo(1)).toBe(false);
		responder(1, propuestaDe(200));

		expect(propuesta.pending()).toBe(false);
		expect(montoEnPantalla(propuesta)).toEqual([100]);
		propuesta.request(entrada(300), 'auto');
		propuesta.cancel();
		vi.advanceTimersByTime(ALLOCATION_DEBOUNCE_MS);
		expect(proponerReparto).toHaveBeenCalledTimes(2);
	});

	it('`clear` cancela lo pendiente y deja la pantalla sin reparto', () => {
		const { propuesta, proponerReparto } = crearConRespuestaInmediata();
		propuesta.request(entrada(100), 'now');
		propuesta.request(entrada(200), 'auto');

		propuesta.clear();
		vi.advanceTimersByTime(ALLOCATION_DEBOUNCE_MS);

		expect(proponerReparto).toHaveBeenCalledTimes(1);
		expect(propuesta.applications()).toEqual([]);
		expect(propuesta.applied()).toBeNull();
		expect(propuesta.surplus()).toBe(0);
		expect(propuesta.pending()).toBe(false);
	});

	it('tras `clear`, volver a la misma entrada pide de nuevo: no queda memoria del reparto borrado (T02)', () => {
		const { propuesta, proponerReparto } = crearConRespuestaInmediata();
		propuesta.request(entrada(100), 'now');
		propuesta.clear();

		expect(propuesta.request(entrada(100), 'auto')).toBe(true);
		vi.advanceTimersByTime(ALLOCATION_DEBOUNCE_MS);
		expect(proponerReparto).toHaveBeenCalledTimes(2);
		expect(montoEnPantalla(propuesta)).toEqual([100]);
	});
});

describe('AllocationProposalService — fallos del pedido', () => {
	it('un fallo no corta el stream: marca la entrada que falló y el pedido siguiente funciona', () => {
		const { propuesta, responder, fallar } = crearConRespuestasPendientes();
		propuesta.request(entrada(100), 'now');

		fallar(0);
		expect(propuesta.failed()).toEqual(entrada(100));
		expect(propuesta.pending()).toBe(false);

		propuesta.request(entrada(200), 'now');
		responder(1, propuestaDe(200));
		expect(montoEnPantalla(propuesta)).toEqual([200]);
		expect(propuesta.failed()).toBeNull();
	});

	it('nunca reintenta solo lo que falló (un 429 no se repite): solo `forced` vuelve a pedirlo', () => {
		const { propuesta, proponerReparto, fallar } = crearConRespuestasPendientes();
		propuesta.request(entrada(100), 'now');
		fallar(0);

		expect(propuesta.request(entrada(100), 'auto')).toBe(false);
		expect(propuesta.request(entrada(100), 'now')).toBe(false);
		vi.advanceTimersByTime(ALLOCATION_DEBOUNCE_MS);
		expect(proponerReparto).toHaveBeenCalledTimes(1);

		expect(propuesta.request(entrada(100), 'forced')).toBe(true);
		expect(proponerReparto).toHaveBeenCalledTimes(2);
	});

	it('volver a la entrada que falló cancela lo que se esperaba para otra', () => {
		const { propuesta, proponerReparto, fallar } = crearConRespuestasPendientes();
		propuesta.request(entrada(100), 'now');
		fallar(0);
		propuesta.request(entrada(200), 'auto');

		expect(propuesta.request(entrada(100), 'auto')).toBe(false);
		vi.advanceTimersByTime(ALLOCATION_DEBOUNCE_MS);

		expect(proponerReparto).toHaveBeenCalledTimes(1);
		expect(propuesta.pending()).toBe(false);
	});

	it('tras un fallo el reparto anterior sigue a la vista', () => {
		const { propuesta, responder, fallar } = crearConRespuestasPendientes();
		propuesta.request(entrada(50), 'now');
		responder(0, propuestaDe(50));
		propuesta.request(entrada(100), 'now');

		fallar(1);

		expect(montoEnPantalla(propuesta)).toEqual([50]);
		expect(propuesta.applied()?.input).toEqual(entrada(50));
		expect(propuesta.failed()).toEqual(entrada(100));
	});
});

describe('AllocationProposalService — reparto editado a mano (T07)', () => {
	it('editar cancela el pedido pendiente: su respuesta no pisa lo editado', () => {
		const { propuesta, responder } = crearConRespuestasPendientes();
		propuesta.request(entrada(100), 'now');
		responder(0, propuestaDe(100));
		propuesta.request(entrada(200), 'now');

		propuesta.edit({ index: 0, field: 'montoBase', value: 120 });
		responder(1, propuestaDe(200));

		expect(montoEnPantalla(propuesta)).toEqual([120]);
		expect(propuesta.edited()).toBe(true);
		expect(propuesta.pending()).toBe(false);
		expect(propuesta.applied()?.proposal.aplicaciones[0].montoBase).toBe(100);
	});

	it('un importe negativo queda en cero', () => {
		const { propuesta } = crearConRespuestaInmediata();
		propuesta.request(entrada(100), 'now');

		propuesta.edit({ index: 0, field: 'montoRecargo', value: -5 });

		expect(propuesta.applications()[0].montoRecargo).toBe(0);
	});

	it('editar deja atrás el fallo de esa entrada: el cajero tomó el reparto a mano', () => {
		const { propuesta, responder, fallar } = crearConRespuestasPendientes();
		propuesta.request(entrada(100), 'now');
		responder(0, propuestaDe(100));
		propuesta.request(entrada(100), 'forced');
		fallar(1);
		expect(propuesta.failed()).toEqual(entrada(100));

		propuesta.edit({ index: 0, field: 'montoBase', value: 90 });

		expect(propuesta.failed()).toBeNull();
	});

	it('una propuesta nueva reemplaza lo editado y deja de contar como editada', () => {
		const { propuesta } = crearConRespuestaInmediata();
		propuesta.request(entrada(100), 'now');
		propuesta.edit({ index: 0, field: 'montoBase', value: 90 });

		propuesta.request(entrada(100), 'forced');

		expect(montoEnPantalla(propuesta)).toEqual([100]);
		expect(propuesta.edited()).toBe(false);
	});

	it('borrar un reparto editado al cambiar los alumnos deja el aviso; sin edición, no', () => {
		const { propuesta } = crearConRespuestaInmediata();
		propuesta.request(entrada(100), 'now');
		propuesta.clear(true);
		expect(propuesta.editsDiscarded()).toBe(false);

		propuesta.request(entrada(100), 'now');
		propuesta.edit({ index: 0, field: 'montoBase', value: 90 });
		propuesta.clear(true);
		expect(propuesta.editsDiscarded()).toBe(true);
	});

	it('el aviso sigue con el reparto recalculado y se va al editar, al volver a proponer o al limpiar', () => {
		const { propuesta } = crearConRespuestaInmediata();
		const conAviso = () => {
			propuesta.request(entrada(100), 'now');
			propuesta.edit({ index: 0, field: 'montoBase', value: 90 });
			propuesta.clear(true);
			propuesta.request(entrada(100, '2026-11-27', [280]), 'auto');
			vi.advanceTimersByTime(ALLOCATION_DEBOUNCE_MS);
		};

		conAviso();
		expect(montoEnPantalla(propuesta)).toEqual([100]);
		expect(propuesta.editsDiscarded()).toBe(true);
		propuesta.edit({ index: 0, field: 'montoBase', value: 80 });
		expect(propuesta.editsDiscarded()).toBe(false);

		conAviso();
		propuesta.request(entrada(100, '2026-11-27', [280]), 'forced');
		expect(propuesta.editsDiscarded()).toBe(false);

		conAviso();
		propuesta.clear();
		expect(propuesta.editsDiscarded()).toBe(false);
	});
});

describe('AllocationProposalService — estado frente a la entrada actual', () => {
	it('compara el reparto en pantalla con la entrada del formulario y los alumnos marcados', () => {
		const { propuesta } = crearConRespuestaInmediata();
		const marcados = new Set([280, 281]);
		propuesta.request(entrada(100), 'now');

		expect(propuesta.status(entrada(100), marcados)).toEqual({ kind: 'ready' });
		expect(propuesta.status(entrada(100, '2026-11-26'), marcados)).toEqual({ kind: 'outdated' });
		expect(propuesta.status(null, marcados)).toEqual({ kind: 'idle' });

		propuesta.request(entrada(120), 'auto');
		expect(propuesta.status(entrada(120), marcados)).toEqual({ kind: 'pending' });
	});
});

describe('AllocationProposalService — sobrante', () => {
	it('expone el sobrante de la propuesta en pantalla', () => {
		const proponerReparto = vi.fn(() => of({ aplicaciones: [], sobrante: 150 }));
		TestBed.configureTestingModule({
			providers: [AllocationProposalService, { provide: PagosApiService, useValue: { proponerReparto } }],
		});
		const propuesta = TestBed.inject(AllocationProposalService);

		propuesta.request(entrada(150), 'now');

		expect(propuesta.surplus()).toBe(150);
		expect(propuesta.applications()).toEqual([]);
		expect(propuesta.applied()?.input).toEqual(entrada(150));
	});
});
