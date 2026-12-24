import { describe, expect, it } from 'vitest';

import type { CuentaCargo, EstadoCuenta } from '@data/models';
import { abbreviateMonth, firstName, summarizeAccount } from './student-account.logic';

function cargo(parcial: Partial<CuentaCargo>): CuentaCargo {
	return {
		cargoId: 1,
		concepto: 'Pensión',
		cuota: 'Marzo',
		anio: 2026,
		vencimiento: '2026-03-31T00:00:00',
		fueraDeFechaDesde: null,
		montoBase: 300,
		ajuste: 0,
		pagadoBase: 0,
		pagadoRecargo: 0,
		recargo: 0,
		recargoCongelado: false,
		recargoOrigen: 'Ninguno',
		saldo: 300,
		estado: 'EnPlazo',
		datoConfirmado: true,
		anioSinParametros: false,
		...parcial,
	};
}

function cuenta(parcial: Partial<EstadoCuenta>): EstadoCuenta {
	return {
		estudianteId: 280,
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

const vencida = (cargoId: number, cuota: string, saldo = 325): CuentaCargo =>
	cargo({ cargoId, cuota, estado: 'Vencida', saldo, recargo: 5 });

describe('student-account.logic — resumen de lo que debe el alumno (A1-P01)', () => {
	it('con deuda vencida dice cuánto y nombra las cuotas vencidas abreviadas', () => {
		const resumen = summarizeAccount(
			cuenta({ deudaVencida: 650, pendienteTotal: 1190, cargos: [vencida(1, 'Septiembre'), vencida(2, 'Octubre')] }),
		);

		expect(resumen.text).toBe('Debe S/ 650.00 · 2 cuotas vencidas (Sept., Oct.)');
		expect(resumen.overdueDebt).toBe(650);
	});

	it('una sola cuota vencida va en singular', () => {
		const resumen = summarizeAccount(cuenta({ deudaVencida: 325, pendienteTotal: 325, cargos: [vencida(1, 'Octubre')] }));

		expect(resumen.text).toBe('Debe S/ 325.00 · 1 cuota vencida (Oct.)');
	});

	it('con más de 3 cuotas vencidas las cuenta sin nombrarlas', () => {
		const cargos = [vencida(1, 'Julio'), vencida(2, 'Agosto'), vencida(3, 'Septiembre'), vencida(4, 'Octubre')];
		const resumen = summarizeAccount(cuenta({ deudaVencida: 1300, pendienteTotal: 1300, cargos }));

		expect(resumen.text).toBe('Debe S/ 1,300.00 · 4 cuotas vencidas');
	});

	it('«Pendiente» y «En plazo» no cuentan como vencidas: la matrícula del año siguiente no es deuda vencida', () => {
		const cargos = [
			vencida(1, 'Octubre'),
			cargo({ cargoId: 2, cuota: 'Noviembre', estado: 'EnPlazo', saldo: 320 }),
			cargo({ cargoId: 3, concepto: 'Matrícula', cuota: null, anio: 2027, vencimiento: null, estado: 'Pendiente', saldo: 350 }),
		];
		const resumen = summarizeAccount(cuenta({ deudaVencida: 325, pendienteTotal: 995, cargos }));

		expect(resumen.text).toBe('Debe S/ 325.00 · 1 cuota vencida (Oct.)');
	});

	it('una cuota vencida sin etiqueta de cuota se nombra por su concepto', () => {
		const cargos = [cargo({ cargoId: 1, concepto: 'UTILES', cuota: null, estado: 'Vencida', saldo: 80 })];

		expect(summarizeAccount(cuenta({ deudaVencida: 80, pendienteTotal: 80, cargos })).text).toBe(
			'Debe S/ 80.00 · 1 cuota vencida (Útiles)',
		);
	});

	it('sin deuda vencida muestra el pendiente total y no ofrece monto', () => {
		const cargos = [cargo({ cargoId: 2, cuota: 'Noviembre', estado: 'EnPlazo', saldo: 1190 })];
		const resumen = summarizeAccount(cuenta({ deudaVencida: 0, pendienteTotal: 1190, cargos }));

		expect(resumen.text).toBe('Sin deuda vencida · Pendiente total S/ 1,190.00');
		expect(resumen.overdueDebt).toBe(0);
	});

	it('sin deuda vencida ni pendiente: «Sin deuda pendiente.»', () => {
		const resumen = summarizeAccount(cuenta({ cargos: [cargo({ estado: 'Pagado', saldo: 0 })] }));

		expect(resumen.text).toBe('Sin deuda pendiente.');
		expect(resumen.overdueDebt).toBe(0);
	});

	it('los cargos «por confirmar» no entran en el texto: se cuentan aparte con la cifra del estado de cuenta', () => {
		const uno = summarizeAccount(
			cuenta({ deudaVencida: 650, pendienteTotal: 650, cargosSinDato: 1, cargos: [vencida(1, 'Septiembre'), vencida(2, 'Octubre')] }),
		);
		const dos = summarizeAccount(cuenta({ pendienteTotal: 100, cargosSinDato: 2 }));
		const sinDeuda = summarizeAccount(cuenta({ cargosSinDato: 1 }));

		expect(uno.text).toBe('Debe S/ 650.00 · 2 cuotas vencidas (Sept., Oct.)');
		expect(dos.text).toBe('Sin deuda vencida · Pendiente total S/ 100.00');
		expect(sinDeuda.text).toBe('Sin deuda pendiente.');
		expect([uno, dos, sinDeuda].map((r) => r.pendingConfirmation)).toEqual([1, 2, 1]);
	});

	it('un cargo «sin dato» con montoBase 320 no aparece con monto en ningún texto (INV-PG14)', () => {
		const sinDato = cargo({ cargoId: 9, cuota: 'Abril', montoBase: 320, saldo: 0, estado: 'SinDato', datoConfirmado: false });
		const conDeuda = summarizeAccount(
			cuenta({ deudaVencida: 325, pendienteTotal: 325, cargosSinDato: 1, cargos: [vencida(1, 'Octubre'), sinDato] }),
		);
		const sinDeuda = summarizeAccount(cuenta({ cargosSinDato: 1, cargos: [sinDato] }));

		for (const resumen of [conDeuda, sinDeuda]) {
			expect(JSON.stringify(resumen)).not.toContain('320');
			expect(resumen.text).not.toContain('Abr.');
		}
		expect(conDeuda.text).toBe('Debe S/ 325.00 · 1 cuota vencida (Oct.)');
		expect(conDeuda.pendingConfirmation).toBe(1);
	});

	it('avisa si algún año no tiene parámetros de cobranza (su deuda no se calcula)', () => {
		expect(summarizeAccount(cuenta({ cargos: [cargo({ anioSinParametros: true, estado: 'SinDato', saldo: 0 })] })).missingParameters).toBe(true);
		expect(summarizeAccount(cuenta({ cargos: [cargo({})] })).missingParameters).toBe(false);
	});
});

describe('student-account.logic — abreviatura de meses', () => {
	it.each([
		['Enero', 'Ene.'],
		['Febrero', 'Feb.'],
		['Marzo', 'Mar.'],
		['Abril', 'Abr.'],
		['Mayo', 'May.'],
		['Junio', 'Jun.'],
		['Julio', 'Jul.'],
		['Agosto', 'Ago.'],
		['Septiembre', 'Sept.'],
		['Setiembre', 'Set.'],
		['Octubre', 'Oct.'],
		['Noviembre', 'Nov.'],
		['Diciembre', 'Dic.'],
	])('%s → %s', (mes, abreviado) => {
		expect(abbreviateMonth(mes)).toBe(abreviado);
	});

	it('no distingue mayúsculas, tildes ni espacios alrededor', () => {
		expect(abbreviateMonth('SEPTIEMBRE')).toBe('Sept.');
		expect(abbreviateMonth('setiembre')).toBe('Set.');
		expect(abbreviateMonth(' márzo ')).toBe('Mar.');
	});

	it('una etiqueta que no es un mes queda tal cual', () => {
		expect(abbreviateMonth('Cuota 3')).toBe('Cuota 3');
		expect(abbreviateMonth('Marzo 2026')).toBe('Marzo 2026');
	});
});

describe('student-account.logic — nombre de pila', () => {
	it('toma la primera palabra tras la coma de «Apellidos, Nombres», en tipo título', () => {
		expect(firstName('PÉREZ GÓMEZ, VALERIA ANDREA')).toBe('Valeria');
		expect(firstName('Pérez, ana')).toBe('Ana');
		expect(firstName(' ÁLVAREZ,  ÁNGEL ')).toBe('Ángel');
	});

	it('sin coma toma la primera palabra; vacío no inventa un nombre', () => {
		expect(firstName('Valeria Pérez')).toBe('Valeria');
		expect(firstName('')).toBe('');
		expect(firstName('Pérez, ')).toBe('');
	});
});
