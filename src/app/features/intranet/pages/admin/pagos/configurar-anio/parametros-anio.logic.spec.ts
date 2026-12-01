import { describe, expect, it } from 'vitest';

import { leerImporte, motivoNoGuardarParametros, textoImporte } from './parametros-anio.logic';

describe('leerImporte', () => {
	it.each([
		['20', 20],
		['5,5', 5.5],
		['S/ 20.50', 20.5],
		['0', 0],
	])('lee «%s» como %d (la coma son céntimos, no miles)', (texto, valor) => {
		expect(leerImporte(texto)).toEqual({ valor, error: null });
	});

	it('un campo vacío no tiene valor ni error', () => {
		expect(leerImporte('  ')).toEqual({ valor: null, error: null });
	});

	it.each(['-3', 'abc', '12abc', '1,234', '1.234,50'])('rechaza «%s» y dice por qué', (texto) => {
		const lectura = leerImporte(texto);

		expect(lectura.valor).toBeNull();
		expect(lectura.error).toBeTruthy();
	});
});

describe('textoImporte', () => {
	it('muestra dos decimales, o nada si no hay valor', () => {
		expect(textoImporte(20)).toBe('20.00');
		expect(textoImporte(null)).toBe('');
		expect(textoImporte(undefined)).toBe('');
	});
});

describe('motivoNoGuardarParametros', () => {
	it('nombra los campos y la fecha que impiden guardar', () => {
		expect(
			motivoNoGuardarParametros({
				camposPorCorregir: ['Recargo por cuota vencida'],
				fechaEnAnio: false,
				hayCambios: true,
			}),
		).toBe(
			'Para guardar, completa o corrige «Recargo por cuota vencida» y «Fecha inicial del sistema».',
		);
	});

	it('con todo válido y cambios, se puede guardar', () => {
		expect(
			motivoNoGuardarParametros({
				camposPorCorregir: [],
				fechaEnAnio: true,
				hayCambios: true,
			}),
		).toBeNull();
	});
});
