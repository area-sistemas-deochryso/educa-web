import { describe, expect, it } from 'vitest';

import { fieldsFlaggedByServer, invalidFields } from './payment-fields.logic';
import type { CampoPago } from './registrar-pago.logic';

describe('fieldsFlaggedByServer', () => {
	it.each([
		['PAGO_MONTO_INVALIDO', ['monto']],
		['PAGO_MINIMO_NO_ALCANZADO', ['monto']],
		['PAGO_FECHA_FUTURA', ['fecha']],
		['PAGO_MEDIO_INVALIDO', ['medio']],
		['PAGO_COMPROBANTE_REQUERIDO', ['comprobante']],
		['PAGO_IDENTIFICACION_INCOMPLETA', ['hora', 'banco']],
		['PAGO_OPERACION_DUPLICADA', ['banco', 'operacion']],
	])('%s señala %j', (codigo, campos) => {
		expect(fieldsFlaggedByServer(codigo)).toEqual(campos);
	});

	it.each([
		'PAGO_APLICACION_SUMA_INVALIDA',
		'PAGO_APLICACION_EXCEDE_SALDO',
		'PAGO_CARGO_NO_APLICABLE',
		'PAGO_PARAMETRO_ANIO_INEXISTENTE',
		'IDEMPOTENCIA_EN_CURSO',
		'CODIGO_DESCONOCIDO',
	])('%s no señala ningún campo del formulario', (codigo) => {
		expect(fieldsFlaggedByServer(codigo)).toEqual([]);
	});

	it('sin código no señala nada', () => {
		expect(fieldsFlaggedByServer(null)).toEqual([]);
		expect(fieldsFlaggedByServer(undefined)).toEqual([]);
		expect(fieldsFlaggedByServer('')).toEqual([]);
	});
});

describe('invalidFields', () => {
	const tocados = (...campos: CampoPago[]): ReadonlySet<CampoPago> => new Set(campos);

	it('un faltante sin visitar no se marca; visitado sí', () => {
		expect([...invalidFields({ missing: ['monto', 'comprobante'], touched: tocados(), errorCode: null })]).toEqual([]);
		expect([
			...invalidFields({ missing: ['monto', 'comprobante'], touched: tocados('comprobante'), errorCode: null }),
		]).toEqual(['comprobante']);
	});

	it('un campo visitado y completo no se marca', () => {
		expect([...invalidFields({ missing: [], touched: tocados('monto', 'fecha'), errorCode: null })]).toEqual([]);
	});

	it('lo que señala el servidor se marca aunque no se haya visitado, sumado a los faltantes visitados', () => {
		const invalidos = invalidFields({
			missing: ['comprobante'],
			touched: tocados('comprobante'),
			errorCode: 'PAGO_IDENTIFICACION_INCOMPLETA',
		});
		expect([...invalidos].sort()).toEqual(['banco', 'comprobante', 'hora']);
	});
});
