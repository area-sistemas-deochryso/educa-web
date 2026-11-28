import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import type { EstadoCuenta } from '@data/models';
import { PagosApiService } from '../services/pagos-api.service';
import { StudentAccountService } from './student-account.service';

function cuentaDe(estudianteId: number, deudaVencida = 650): EstadoCuenta {
	return {
		estudianteId,
		estudiante: 'PÉREZ GÓMEZ, VALERIA',
		fecha: '2026-11-27T00:00:00',
		categoria: deudaVencida > 0 ? 'ConDeuda' : 'AlDia',
		tieneDatosSinConfirmar: false,
		cargosSinDato: 0,
		deudaVencida,
		pendienteTotal: deudaVencida,
		cargos: [],
		pagos: [],
		ajustes: [],
		salonId: null,
		salon: null,
	};
}

/** Cada lectura queda pendiente hasta que el test la responde (por orden de llamada). */
function crearConLecturas() {
	const lecturas: Subject<EstadoCuenta>[] = [];
	const estadoCuenta = vi.fn((_id: number) => {
		const respuesta = new Subject<EstadoCuenta>();
		lecturas.push(respuesta);
		return respuesta.asObservable();
	});
	TestBed.configureTestingModule({
		providers: [StudentAccountService, { provide: PagosApiService, useValue: { estadoCuenta } }],
	});
	const responder = (llamada: number, cuenta: EstadoCuenta) => {
		lecturas[llamada].next(cuenta);
		lecturas[llamada].complete();
	};
	const fallar = (llamada: number) => lecturas[llamada].error({ status: 500 });
	return { cuenta: TestBed.inject(StudentAccountService), estadoCuenta, responder, fallar };
}

describe('StudentAccountService — una lectura por alumno', () => {
	it('lee una sola vez al elegir al alumno y mientras tanto no hay cifras', () => {
		const { cuenta, estadoCuenta, responder } = crearConLecturas();

		cuenta.load(280);
		expect(estadoCuenta).toHaveBeenCalledTimes(1);
		expect(estadoCuenta).toHaveBeenCalledWith(280);
		expect(cuenta.loading()).toBe(true);
		expect(cuenta.account()).toBeNull();

		responder(0, cuentaDe(280));
		expect(cuenta.account()?.deudaVencida).toBe(650);
		expect(cuenta.loading()).toBe(false);
		expect(cuenta.error()).toBe(false);
		expect(cuenta.stale()).toBe(false);
	});

	it('la cuenta de un alumno anterior se descarta aunque llegue después que la del nuevo (T05)', () => {
		const { cuenta, responder } = crearConLecturas();
		cuenta.load(280);
		cuenta.load(90);

		responder(1, cuentaDe(90, 100));
		responder(0, cuentaDe(280, 650));

		expect(cuenta.account()?.estudianteId).toBe(90);
		expect(cuenta.account()?.deudaVencida).toBe(100);
	});

	it('la cuenta de un alumno anterior que llega antes que la del nuevo tampoco se muestra', () => {
		const { cuenta, responder } = crearConLecturas();
		cuenta.load(280);
		cuenta.load(90);

		responder(0, cuentaDe(280));
		expect(cuenta.account()).toBeNull();
		expect(cuenta.loading()).toBe(true);
	});

	it('una respuesta que no es del alumno pedido no se muestra: queda como lectura fallida', () => {
		const { cuenta, responder } = crearConLecturas();
		cuenta.load(280);

		responder(0, cuentaDe(999));

		expect(cuenta.account()).toBeNull();
		expect(cuenta.error()).toBe(true);
		expect(cuenta.loading()).toBe(false);
	});

	it('si la lectura falla queda el aviso, sin cifras', () => {
		const { cuenta, fallar } = crearConLecturas();
		cuenta.load(280);

		fallar(0);

		expect(cuenta.account()).toBeNull();
		expect(cuenta.error()).toBe(true);
		expect(cuenta.loading()).toBe(false);
	});

	it('sin alumno elegido cancela la lectura en vuelo', () => {
		const { cuenta, responder } = crearConLecturas();
		cuenta.load(280);

		cuenta.clear();
		responder(0, cuentaDe(280));

		expect(cuenta.account()).toBeNull();
		expect(cuenta.loading()).toBe(false);
	});
});

describe('StudentAccountService — relectura tras un pago (T14)', () => {
	it('mientras relee la cuenta queda desactualizada; al llegar, las cifras nuevas', () => {
		const { cuenta, estadoCuenta, responder } = crearConLecturas();
		cuenta.load(280);
		responder(0, cuentaDe(280, 650));

		cuenta.refresh();
		expect(estadoCuenta).toHaveBeenCalledTimes(2);
		expect(estadoCuenta).toHaveBeenLastCalledWith(280);
		expect(cuenta.stale()).toBe(true);
		expect(cuenta.loading()).toBe(false);

		responder(1, cuentaDe(280, 550));
		expect(cuenta.stale()).toBe(false);
		expect(cuenta.account()?.deudaVencida).toBe(550);
	});

	it('si la relectura falla se borran las cifras de antes del pago', () => {
		const { cuenta, responder, fallar } = crearConLecturas();
		cuenta.load(280);
		responder(0, cuentaDe(280, 650));

		cuenta.refresh();
		fallar(1);

		expect(cuenta.account()).toBeNull();
		expect(cuenta.error()).toBe(true);
		expect(cuenta.stale()).toBe(false);
	});

	it('sin alumno elegido no relee nada (T22)', () => {
		const { cuenta, estadoCuenta } = crearConLecturas();

		cuenta.refresh();

		expect(estadoCuenta).not.toHaveBeenCalled();
		expect(cuenta.stale()).toBe(false);
	});

	it('elegir otro alumno cancela la relectura del anterior', () => {
		const { cuenta, responder } = crearConLecturas();
		cuenta.load(280);
		responder(0, cuentaDe(280, 650));
		cuenta.refresh();

		cuenta.load(90);
		responder(1, cuentaDe(280, 550));
		expect(cuenta.account()).toBeNull();

		responder(2, cuentaDe(90, 100));
		expect(cuenta.account()?.estudianteId).toBe(90);
	});
});

describe('StudentAccountService — esperar la cuenta al día', () => {
	it('con la cuenta al día corre en el acto, sin otra lectura', () => {
		const { cuenta, estadoCuenta, responder } = crearConLecturas();
		cuenta.load(280);
		responder(0, cuentaDe(280));
		const usar = vi.fn();

		cuenta.whenReady(usar);

		expect(usar).toHaveBeenCalledWith(expect.objectContaining({ estudianteId: 280 }));
		expect(estadoCuenta).toHaveBeenCalledTimes(1);
	});

	it('con la lectura en vuelo espera a que llegue', () => {
		const { cuenta, responder } = crearConLecturas();
		cuenta.load(280);
		const usar = vi.fn();

		cuenta.whenReady(usar);
		expect(usar).not.toHaveBeenCalled();

		responder(0, cuentaDe(280));
		expect(usar).toHaveBeenCalledTimes(1);
	});

	it('con la cuenta desactualizada espera la relectura, nunca usa las cifras de antes del pago', () => {
		const { cuenta, responder } = crearConLecturas();
		cuenta.load(280);
		responder(0, cuentaDe(280, 650));
		cuenta.refresh();
		const usar = vi.fn();

		cuenta.whenReady(usar);
		expect(usar).not.toHaveBeenCalled();

		responder(1, cuentaDe(280, 550));
		expect(usar).toHaveBeenCalledWith(expect.objectContaining({ deudaVencida: 550 }));
	});

	it('tras una lectura fallida entrega `null` en el acto y no vuelve a leer por su cuenta (sin reintento automático)', () => {
		const { cuenta, estadoCuenta, fallar } = crearConLecturas();
		cuenta.load(280);
		fallar(0);
		const usar = vi.fn();

		cuenta.whenReady(usar);

		expect(usar).toHaveBeenCalledWith(null);
		expect(estadoCuenta).toHaveBeenCalledTimes(1);
	});

	it('elegir otro alumno descarta lo que esperaba la cuenta del anterior', () => {
		const { cuenta, responder } = crearConLecturas();
		cuenta.load(280);
		const usar = vi.fn();
		cuenta.whenReady(usar);

		cuenta.load(90);
		responder(1, cuentaDe(90));

		expect(usar).not.toHaveBeenCalled();
	});

	it('sin alumno elegido no hace nada', () => {
		const { cuenta, estadoCuenta } = crearConLecturas();
		const usar = vi.fn();

		cuenta.whenReady(usar);

		expect(usar).not.toHaveBeenCalled();
		expect(estadoCuenta).not.toHaveBeenCalled();
	});
});
