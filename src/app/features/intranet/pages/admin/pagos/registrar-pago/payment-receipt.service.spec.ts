import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import type { EstadoCuenta, RegistrarPagoPayload, RepartoAplicacion } from '@data/models';
import { PagosApiService } from '../services/pagos-api.service';
import { type ReceiptSnapshot, receiptSnapshot } from './payment-receipt.logic';
import { PaymentReceiptService } from './payment-receipt.service';
import { StudentAccountService } from './student-account.service';

const valeria = { id: 280, nombre: 'PÉREZ GÓMEZ, VALERIA' };

const aplicacionDe = (cargoId: number, estudianteId: number): RepartoAplicacion => ({
	cargoId,
	estudianteId,
	estudiante: estudianteId === 280 ? 'PÉREZ GÓMEZ, VALERIA' : 'PÉREZ GÓMEZ, LUIS',
	concepto: 'Pensión',
	cuota: 'Septiembre',
	vencimiento: null,
	montoBase: 100,
	montoRecargo: 0,
});

/** Recibo de un pago que cubrió estos cargos (`[cargoId, estudianteId]`), enviado por Valeria. */
function reciboDe(...cargos: [number, number][]): ReceiptSnapshot {
	const aplicaciones = cargos.map(([cargoId, estudianteId]) => aplicacionDe(cargoId, estudianteId));
	const payload: RegistrarPagoPayload = {
		monto: 100 * aplicaciones.length,
		fechaPago: '2026-11-27',
		horaPago: null,
		medio: 'EFECTIVO',
		bancoOrigen: null,
		numeroOperacion: null,
		comprobante: 'S/N',
		observaciones: null,
		aplicaciones: aplicaciones.map(({ cargoId, montoBase, montoRecargo }) => ({ cargoId, montoBase, montoRecargo })),
	};
	return receiptSnapshot(payload, aplicaciones, valeria);
}

function cuentaDe(estudianteId: number, deudaVencida = 0): EstadoCuenta {
	return {
		estudianteId,
		estudiante: 'PÉREZ GÓMEZ, VALERIA',
		fecha: '2026-11-27T00:00:00',
		categoria: 'AlDia',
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

/** Cada `estadoCuenta(id)` queda pendiente hasta que el test la responde; `lecturaDe(id)` da la última de ese alumno. */
function crearConLecturas() {
	const lecturas: { id: number; respuesta: Subject<EstadoCuenta> }[] = [];
	const estadoCuenta = vi.fn((id: number) => {
		const respuesta = new Subject<EstadoCuenta>();
		lecturas.push({ id, respuesta });
		return respuesta.asObservable();
	});
	TestBed.configureTestingModule({
		providers: [PaymentReceiptService, StudentAccountService, { provide: PagosApiService, useValue: { estadoCuenta } }],
	});
	const lecturaDe = (id: number) => {
		const lectura = [...lecturas].reverse().find((l) => l.id === id);
		expect(lectura, `no se leyó la cuenta de ${id}`).toBeTruthy();
		return lectura?.respuesta ?? new Subject<EstadoCuenta>();
	};
	const responder = (id: number, cuenta: EstadoCuenta) => {
		lecturaDe(id).next(cuenta);
		lecturaDe(id).complete();
	};
	const fallar = (id: number) => lecturaDe(id).error({ status: 500 });
	return {
		recibo: TestBed.inject(PaymentReceiptService),
		cuenta: TestBed.inject(StudentAccountService),
		estadoCuenta,
		lecturaDe,
		responder,
		fallar,
	};
}

describe('PaymentReceiptService — recibo del pago', () => {
	it('muestra la instantánea del envío con el id del pago, y se cierra', () => {
		const { recibo } = crearConLecturas();
		const instantanea = reciboDe([1, 280]);

		recibo.open(instantanea, 20);
		expect(recibo.receipt()).toEqual({ ...instantanea, paymentId: 20 });

		recibo.clear();
		expect(recibo.receipt()).toBeNull();
		expect(recibo.accounts().size).toBe(0);
	});

	it('si solo cubrió al que paga no lee nada más: su cuenta es la relectura de la cuenta del pagador', () => {
		const { recibo, estadoCuenta } = crearConLecturas();

		recibo.open(reciboDe([1, 280], [2, 280]), 20);

		expect(estadoCuenta).not.toHaveBeenCalled();
	});
});

describe('PaymentReceiptService — relecturas de los alumnos cubiertos', () => {
	it('relee en paralelo a cada hermano cubierto, una vez cada uno, y aplica cada cuenta al llegar', () => {
		const { recibo, estadoCuenta, responder } = crearConLecturas();

		recibo.open(reciboDe([1, 280], [5, 281], [6, 281], [7, 282]), 20);

		expect(estadoCuenta.mock.calls.map(([id]) => id)).toEqual([281, 282]);
		expect(recibo.accounts().has(281)).toBe(false);

		responder(282, cuentaDe(282));
		expect(recibo.accounts().get(282)?.estudianteId).toBe(282);
		expect(recibo.accounts().has(281)).toBe(false);
	});

	it('el fallo de una relectura queda aislado: esa cuenta es `null` y las demás llegan igual', () => {
		const { recibo, responder, fallar } = crearConLecturas();
		recibo.open(reciboDe([5, 281], [7, 282]), 20);

		fallar(281);
		responder(282, cuentaDe(282));

		expect(recibo.accounts().get(281)).toBeNull();
		expect(recibo.accounts().get(282)?.estudianteId).toBe(282);
	});

	it('una cuenta que no es del alumno pedido no se usa', () => {
		const { recibo, responder } = crearConLecturas();
		recibo.open(reciboDe([5, 281]), 20);

		responder(281, cuentaDe(999));

		expect(recibo.accounts().get(281)).toBeNull();
	});

	it('cerrar el recibo cancela las relecturas en vuelo', () => {
		const { recibo, lecturaDe } = crearConLecturas();
		recibo.open(reciboDe([5, 281], [7, 282]), 20);
		expect(lecturaDe(281).observed).toBe(true);

		recibo.clear();

		expect(lecturaDe(281).observed).toBe(false);
		expect(lecturaDe(282).observed).toBe(false);
	});

	it('el recibo de un pago nuevo no arrastra las cuentas del anterior ni sus respuestas tardías', () => {
		const { recibo, responder } = crearConLecturas();
		recibo.open(reciboDe([5, 281]), 20);
		recibo.open(reciboDe([7, 282]), 21);

		responder(281, cuentaDe(281));

		expect(recibo.accounts().has(281)).toBe(false);
		expect(recibo.receipt()?.paymentId).toBe(21);
	});
});

describe('PaymentReceiptService — cuenta del pagador (T14)', () => {
	it('mientras se relee la cuenta del pagador no la muestra; llegada la relectura, usa esa y no la de antes del pago', () => {
		const { recibo, cuenta, estadoCuenta, responder } = crearConLecturas();
		cuenta.load(280);
		responder(280, cuentaDe(280, 650));

		cuenta.refresh();
		recibo.open(reciboDe([1, 280]), 20);
		expect(recibo.accounts().has(280)).toBe(false);

		responder(280, cuentaDe(280, 550));
		expect(recibo.accounts().get(280)?.deudaVencida).toBe(550);
		expect(estadoCuenta).toHaveBeenCalledTimes(2);
	});

	it('si la relectura del pagador falla, su cuenta queda `null`: no vuelven las cifras de antes del pago', () => {
		const { recibo, cuenta, responder, fallar } = crearConLecturas();
		cuenta.load(280);
		responder(280, cuentaDe(280, 650));

		cuenta.refresh();
		recibo.open(reciboDe([1, 280]), 20);
		fallar(280);

		expect(recibo.accounts().get(280)).toBeNull();
	});
});
