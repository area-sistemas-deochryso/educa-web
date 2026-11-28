import { describe, expect, it } from 'vitest';

import type { CargoEstado, CuentaCargo, EstadoCuenta, RegistrarPagoPayload, RepartoAplicacion } from '@data/models';
import {
	PAYMENT_METHODS,
	RECEIPT_REFRESHING,
	type ReceiptAccounts,
	type ReceiptSnapshot,
	paymentMethodLabel,
	receiptAmountLine,
	receiptCoveredLine,
	receiptDebtLine,
	receiptSnapshot,
} from './payment-receipt.logic';

const valeria = { id: 280, nombre: 'PÉREZ GÓMEZ, VALERIA' };

function aplicacion(cargoId: number, cuota: string | null, parcial: Partial<RepartoAplicacion> = {}): RepartoAplicacion {
	return {
		cargoId,
		estudianteId: 280,
		estudiante: 'PÉREZ GÓMEZ, VALERIA',
		concepto: 'Pensión',
		cuota,
		vencimiento: null,
		montoBase: 100,
		montoRecargo: 0,
		...parcial,
	};
}

/** El payload como lo arma la página: cada aplicación con sus importes, en el mismo orden. */
function payloadDe(aplicaciones: RepartoAplicacion[], parcial: Partial<RegistrarPagoPayload> = {}): RegistrarPagoPayload {
	return {
		monto: aplicaciones.reduce((suma, a) => suma + a.montoBase + a.montoRecargo, 0),
		fechaPago: '2026-11-27',
		horaPago: null,
		medio: 'EFECTIVO',
		bancoOrigen: null,
		numeroOperacion: null,
		comprobante: 'S/N',
		observaciones: null,
		aplicaciones: aplicaciones.map(({ cargoId, montoBase, montoRecargo }) => ({ cargoId, montoBase, montoRecargo })),
		...parcial,
	};
}

const reciboDe = (aplicaciones: RepartoAplicacion[], payer = valeria): ReceiptSnapshot =>
	receiptSnapshot(payloadDe(aplicaciones), aplicaciones, payer);

function cargoEn(cargoId: number, estado: CargoEstado): CuentaCargo {
	return {
		cargoId,
		concepto: 'Pensión',
		cuota: null,
		anio: 2026,
		vencimiento: null,
		fueraDeFechaDesde: null,
		montoBase: 300,
		ajuste: 0,
		pagadoBase: 0,
		pagadoRecargo: 0,
		recargo: 0,
		recargoCongelado: false,
		recargoOrigen: 'Ninguno',
		saldo: estado === 'Pagado' ? 0 : 200,
		estado,
		datoConfirmado: true,
		anioSinParametros: false,
	};
}

function cuentaDe(estudianteId: number, parcial: Partial<EstadoCuenta> = {}): EstadoCuenta {
	return {
		estudianteId,
		estudiante: 'PÉREZ GÓMEZ, VALERIA',
		fecha: '2026-11-27T00:00:00',
		categoria: 'AlDia',
		tieneDatosSinConfirmar: false,
		cargosSinDato: 0,
		deudaVencida: 0,
		pendienteTotal: 0,
		cargos: [],
		pagos: [],
		ajustes: [],
		salonId: null,
		salon: null,
		...parcial,
	};
}

const cuentas = (...lista: [number, EstadoCuenta | null][]): ReceiptAccounts => new Map(lista);

describe('payment-receipt.logic — medios de pago', () => {
	it('lista los seis medios en el orden del formulario y da la etiqueta de cada uno', () => {
		expect(PAYMENT_METHODS.map((m) => m.value)).toEqual(['EFECTIVO', 'TRANSFERENCIA', 'DEPOSITO', 'YAPE', 'PLIN', 'OTRO']);
		expect(paymentMethodLabel('DEPOSITO')).toBe('Depósito');
		expect(paymentMethodLabel('EFECTIVO')).toBe('Efectivo');
	});
});

describe('payment-receipt.logic — instantánea del envío (T10)', () => {
	it('guarda el payload enviado, el pagador y la etiqueta del medio', () => {
		const aplicaciones = [aplicacion(1, 'Septiembre')];
		const payload = payloadDe(aplicaciones, { medio: 'DEPOSITO', comprobante: 'B001-123' });

		const recibo = receiptSnapshot(payload, aplicaciones, valeria);

		expect(recibo.payload).toEqual(payload);
		expect(recibo.methodLabel).toBe('Depósito');
		expect(recibo.payer).toEqual(valeria);
	});

	it('nombra cada cargo por concepto y cuota, en el orden del reparto, con su alumno', () => {
		const recibo = reciboDe([
			aplicacion(1, 'Septiembre'),
			aplicacion(2, null, { concepto: 'MATRICULA', estudianteId: 281, estudiante: 'PÉREZ GÓMEZ, LUIS' }),
		]);

		expect(recibo.charges).toEqual([
			{ cargoId: 1, studentId: 280, studentName: 'PÉREZ GÓMEZ, VALERIA', label: 'Pensión Septiembre' },
			{ cargoId: 2, studentId: 281, studentName: 'PÉREZ GÓMEZ, LUIS', label: 'Matrícula' },
		]);
	});

	it('deja fuera un cargo que no recibió nada (editado a 0) y conserva uno que solo recibió recargo', () => {
		const recibo = reciboDe([
			aplicacion(1, 'Septiembre', { montoBase: 0, montoRecargo: 0 }),
			aplicacion(2, 'Octubre', { montoBase: 0, montoRecargo: 5 }),
		]);

		expect(recibo.charges.map((c) => c.cargoId)).toEqual([2]);
	});

	it('el payload decide qué se pagó: una etiqueta del reparto sin aplicación enviada no aparece', () => {
		const enviadas = [aplicacion(1, 'Septiembre')];
		const recibo = receiptSnapshot(payloadDe(enviadas), [...enviadas, aplicacion(9, 'Diciembre')], valeria);

		expect(recibo.charges.map((c) => c.cargoId)).toEqual([1]);
	});
});

describe('payment-receipt.logic — monto, medio y comprobante', () => {
	it('dice el monto enviado, el medio y el comprobante', () => {
		const aplicaciones = [aplicacion(1, 'Septiembre')];
		const recibo = receiptSnapshot(payloadDe(aplicaciones), aplicaciones, valeria);

		expect(receiptAmountLine(recibo)).toBe('S/ 100.00 · Efectivo · Comprobante S/N');
	});

	it('con otro medio y comprobante usa los del envío', () => {
		const aplicaciones = [aplicacion(1, 'Septiembre', { montoBase: 1234.5 })];
		const payload = payloadDe(aplicaciones, { medio: 'TRANSFERENCIA', comprobante: 'B001-123' });

		expect(receiptAmountLine(receiptSnapshot(payload, aplicaciones, valeria))).toBe(
			'S/ 1,234.50 · Transferencia · Comprobante B001-123',
		);
	});
});

describe('payment-receipt.logic — qué cubrió el pago', () => {
	it('con un solo alumno, el que paga, no repite el nombre que ya da la línea de deuda', () => {
		const recibo = reciboDe([aplicacion(1, 'Septiembre'), aplicacion(2, 'Octubre')]);

		expect(receiptCoveredLine(recibo, cuentas([280, cuentaDe(280)]))).toBe('Cubrió: Pensión Septiembre, Pensión Octubre.');
	});

	it('con un solo alumno y la cuenta releyéndose o sin leer, nombra al que paga: la línea de deuda no lo hace', () => {
		const recibo = reciboDe([aplicacion(1, 'Septiembre')]);

		expect(receiptCoveredLine(recibo, cuentas())).toBe('Cubrió a Valeria: Pensión Septiembre.');
		expect(receiptCoveredLine(recibo, cuentas([280, null]))).toBe('Cubrió a Valeria: Pensión Septiembre.');
	});

	it('nombra al que paga también si la línea de deuda va sin nombre', () => {
		const recibo = reciboDe([aplicacion(1, 'Septiembre')], { id: 280, nombre: '' });

		expect(receiptCoveredLine(recibo, cuentas([280, cuentaDe(280, { estudiante: '' })]))).toBe(
			'Cubrió a Valeria: Pensión Septiembre.',
		);
	});

	it('marca «(parcial)» el cargo que en la cuenta releída no quedó pagado', () => {
		const recibo = reciboDe([aplicacion(1, 'Septiembre'), aplicacion(2, 'Octubre')]);
		const releida = cuentaDe(280, { cargos: [cargoEn(1, 'Pagado'), cargoEn(2, 'Vencida')] });

		expect(receiptCoveredLine(recibo, cuentas([280, releida]))).toBe('Cubrió: Pensión Septiembre, Pensión Octubre (parcial).');
	});

	it('sin la cuenta releída (todavía se lee o falló) o sin el cargo en ella, no marca nada', () => {
		const recibo = reciboDe([aplicacion(1, 'Septiembre')]);

		expect(receiptCoveredLine(recibo, cuentas())).toBe('Cubrió a Valeria: Pensión Septiembre.');
		expect(receiptCoveredLine(recibo, cuentas([280, null]))).toBe('Cubrió a Valeria: Pensión Septiembre.');
		expect(receiptCoveredLine(recibo, cuentas([280, cuentaDe(280, { cargos: [cargoEn(7, 'Vencida')] })]))).toBe(
			'Cubrió: Pensión Septiembre.',
		);
	});

	it('con hermanos, el nombre de pila va antes de cada grupo y el fallo de una cuenta no toca a las demás', () => {
		const luis = { estudianteId: 281, estudiante: 'PÉREZ GÓMEZ, LUIS ALBERTO' };
		const recibo = reciboDe([aplicacion(1, 'Septiembre'), aplicacion(5, 'Septiembre', luis), aplicacion(6, 'Octubre', luis)]);
		const deValeria = cuentaDe(280, { cargos: [cargoEn(1, 'Vencida')] });

		expect(receiptCoveredLine(recibo, cuentas([280, deValeria], [281, null]))).toBe(
			'Cubrió: Valeria: Pensión Septiembre (parcial); Luis: Pensión Septiembre, Pensión Octubre.',
		);

		const deLuis = cuentaDe(281, { cargos: [cargoEn(5, 'Pagado'), cargoEn(6, 'Vencida')] });
		expect(receiptCoveredLine(recibo, cuentas([281, deLuis]))).toBe(
			'Cubrió: Valeria: Pensión Septiembre; Luis: Pensión Septiembre, Pensión Octubre (parcial).',
		);
	});

	it('si solo cubrió a un hermano, lo nombra: no es un cargo del que paga', () => {
		const recibo = reciboDe([aplicacion(5, 'Octubre', { estudianteId: 281, estudiante: 'PÉREZ GÓMEZ, LUIS' })]);

		expect(receiptCoveredLine(recibo, cuentas())).toBe('Cubrió: Luis: Pensión Octubre.');
	});

	it('dos hermanos con el mismo nombre de pila van con el nombre completo', () => {
		const recibo = reciboDe([
			aplicacion(1, 'Septiembre', { estudiante: 'PÉREZ, ANA MARÍA' }),
			aplicacion(5, 'Septiembre', { estudianteId: 281, estudiante: 'PÉREZ, ANA LUCÍA' }),
		]);

		expect(receiptCoveredLine(recibo, cuentas())).toBe(
			'Cubrió: PÉREZ, ANA MARÍA: Pensión Septiembre; PÉREZ, ANA LUCÍA: Pensión Septiembre.',
		);
	});

	it('sin cargos cubiertos no hay línea', () => {
		expect(receiptCoveredLine(reciboDe([]), cuentas())).toBeNull();
	});
});

describe('payment-receipt.logic — lo que debe el pagador después del pago', () => {
	const recibo = reciboDe([aplicacion(1, 'Septiembre')]);

	it('mientras se relee la cuenta lo dice, sin cifras', () => {
		expect(receiptDebtLine(recibo, cuentas())).toBe(RECEIPT_REFRESHING);
		expect(RECEIPT_REFRESHING).toBe('Actualizando el estado de cuenta…');
	});

	it('si la relectura falló no hay línea: nunca las cifras de antes del pago (T14)', () => {
		expect(receiptDebtLine(recibo, cuentas([280, null]))).toBeNull();
	});

	it('dice la deuda vencida con el nombre de pila, o que no tiene', () => {
		expect(receiptDebtLine(recibo, cuentas([280, cuentaDe(280, { deudaVencida: 550, pendienteTotal: 1190 })]))).toBe(
			'Deuda vencida de Valeria: S/ 550.00',
		);
		expect(receiptDebtLine(recibo, cuentas([280, cuentaDe(280, { pendienteTotal: 640 })]))).toBe(
			'Valeria no tiene deuda vencida.',
		);
	});

	it('toma el nombre de la cuenta aunque el de la ruta no traiga coma (T27)', () => {
		const deRuta = reciboDe([aplicacion(1, 'Septiembre')], { id: 280, nombre: 'PÉREZ GÓMEZ VALERIA' });

		expect(receiptDebtLine(deRuta, cuentas([280, cuentaDe(280)]))).toBe('Valeria no tiene deuda vencida.');
	});

	it('si la cuenta no trae nombre usa el del alumno elegido; sin ninguno, la línea va sin nombre (T27)', () => {
		const sinNombre = cuentaDe(280, { estudiante: '', deudaVencida: 550 });
		expect(receiptDebtLine(recibo, cuentas([280, sinNombre]))).toBe('Deuda vencida de Valeria: S/ 550.00');

		const anonimo = reciboDe([aplicacion(1, 'Septiembre')], { id: 280, nombre: '' });
		expect(receiptDebtLine(anonimo, cuentas([280, sinNombre]))).toBe('Deuda vencida: S/ 550.00');
		expect(receiptDebtLine(anonimo, cuentas([280, cuentaDe(280, { estudiante: '' })]))).toBe('Sin deuda vencida.');
	});
});
