import { describe, expect, it } from 'vitest';

import {
	esFichaFirmaRequerida,
	faltantesEstudianteDe,
	faltantesStaffDe,
	nombreDeFicha,
	rutaFicha,
	rutaFirmarFicha,
} from './ficha-requisito.utils';

const err = (faltantes: unknown, status = 400, errorCode = 'FICHA_FIRMA_REQUERIDA') => ({
	status,
	error: { errorCode, data: { faltantes } },
});

describe('esFichaFirmaRequerida', () => {
	it('solo es el 400 con ese errorCode', () => {
		expect(esFichaFirmaRequerida(err([]))).toBe(true);
		expect(esFichaFirmaRequerida(err([], 409))).toBe(false);
		expect(esFichaFirmaRequerida(err([], 400, 'PAGO_MONTO_INVALIDO'))).toBe(false);
		expect(esFichaFirmaRequerida(null)).toBe(false);
	});
});

describe('faltantesStaffDe', () => {
	it('lista cada alumno con su ficha; fichaId ausente o nulo = aún no abierta', () => {
		const lista = faltantesStaffDe(
			err([
				{ estudianteId: 1, estudiante: 'Ana', anio: 2027, periodo: 'REGULAR', fichaId: 9 },
				{ estudianteId: 2, estudiante: 'Beto', anio: 2027, periodo: 'VERANO', fichaId: null },
				{ estudianteId: 3, estudiante: 'Cris', anio: 2027, periodo: 'REGULAR' },
			]),
		);

		expect(lista.map((f) => f.fichaId)).toEqual([9, null, null]);
		expect(lista[1]).toMatchObject({ estudianteId: 2, estudiante: 'Beto', periodo: 'VERANO' });
	});

	it('descarta filas sin alumno, año o periodo válidos y los repetidos', () => {
		const lista = faltantesStaffDe(
			err([
				{ estudianteId: 1, estudiante: 'Ana', anio: 2027, periodo: 'REGULAR', fichaId: 9 },
				{ estudianteId: 1, estudiante: 'Ana', anio: 2027, periodo: 'REGULAR', fichaId: 9 },
				{ estudiante: 'Sin id', anio: 2027, periodo: 'REGULAR' },
				{ estudianteId: 4, estudiante: 'Raro', anio: 2027, periodo: 'OTRO' },
				'texto',
				null,
			]),
		);

		expect(lista).toHaveLength(1);
	});

	it('sin data o con una forma inesperada devuelve lista vacía', () => {
		expect(faltantesStaffDe({ status: 400, error: { errorCode: 'FICHA_FIRMA_REQUERIDA' } })).toEqual([]);
		expect(faltantesStaffDe(err('no es lista'))).toEqual([]);
		expect(faltantesStaffDe(null)).toEqual([]);
	});
});

describe('faltantesEstudianteDe', () => {
	it('conserva solo año y periodo aunque el servidor mande más (INV-PG17)', () => {
		const lista = faltantesEstudianteDe(
			err([{ anio: 2027, periodo: 'REGULAR', estudiante: 'Ana', fichaId: 9, estudianteId: 1 }]),
		);

		expect(lista).toEqual([{ anio: 2027, periodo: 'REGULAR' }]);
	});

	it('no repite el mismo año y periodo', () => {
		const lista = faltantesEstudianteDe(
			err([
				{ anio: 2027, periodo: 'REGULAR' },
				{ anio: 2027, periodo: 'REGULAR' },
				{ anio: 2027, periodo: 'VERANO' },
			]),
		);

		expect(lista).toHaveLength(2);
	});
});

describe('textos y rutas', () => {
	it('nombra la ficha por año y periodo', () => {
		expect(nombreDeFicha({ anio: 2027, periodo: 'VERANO' })).toBe('2027 · verano');
		expect(nombreDeFicha({ anio: 2027, periodo: 'REGULAR' })).toBe('2027 · regular');
	});

	it('firmar y abrir van a las pantallas de fichas', () => {
		expect(rutaFirmarFicha(9).join('/')).toBe('/intranet/admin/pagos/fichas/9/firmar');
		expect(rutaFicha(9).join('/')).toBe('/intranet/admin/pagos/fichas/9');
	});
});
