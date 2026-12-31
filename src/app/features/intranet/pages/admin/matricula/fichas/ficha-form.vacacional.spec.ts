import { describe, expect, it } from 'vitest';

import { fichaVacia, personaVacia } from './ficha-form.model';
import { tieneDatosFueraDeVacacional } from './ficha-form.vacacional';

const hoy = new Date(2026, 11, 2);
const base = () => ({ ...fichaVacia(hoy), periodo: 'VERANO' as const });

describe('ficha-form.vacacional', () => {
	it('una ficha nueva con lo del modo vacacional (país Perú por defecto, sin colegio) no tiene datos de más', () => {
		const f = {
			...base(), documentoNumero: '12345678', nombres: 'Lucía', apellidoPaterno: 'Rojas', apellidoMaterno: 'Paz', telefono: '999',
			gradoId: 2, sedeId: 7, medioPago: 'YAPE' as const, tipoVerano: 'NIVELACION' as const,
		};

		expect(tieneDatosFueraDeVacacional(f)).toBe(false);
	});

	it('la necesidad educativa especial (con su detalle) ya es parte de la ficha reducida, igual que Perú y «Educa»', () => {
		expect(tieneDatosFueraDeVacacional({ ...base(), tieneNecesidadEspecial: true, necesidadEspecialDetalle: 'TDAH' })).toBe(false);
		expect(tieneDatosFueraDeVacacional({ ...base(), colegioProcedencia: 'Educa' })).toBe(false);
	});

	it('un país distinto de Perú sí delata datos de la ficha completa', () => {
		expect(tieneDatosFueraDeVacacional({ ...base(), paisNacimiento: 'Colombia', nacionalidad: 'colombiano' })).toBe(true);
	});

	it('cualquier dato de la ficha completa la delata', () => {
		expect(tieneDatosFueraDeVacacional({ ...base(), sexo: 'F' })).toBe(true);
		expect(tieneDatosFueraDeVacacional({ ...base(), domicilio: 'Av. Lima 1' })).toBe(true);
		expect(tieneDatosFueraDeVacacional({ ...base(), colegioProcedencia: 'San Juan' })).toBe(true);
		expect(tieneDatosFueraDeVacacional({ ...base(), familiaresActivos: { padre: true, madre: false, apoderado: false } })).toBe(true);
		expect(tieneDatosFueraDeVacacional({ ...base(), madre: { ...personaVacia(), telefono: '9' } })).toBe(true);
		expect(tieneDatosFueraDeVacacional({ ...base(), tieneHermanos: true })).toBe(true);
	});

	it('un colegio vacío no cuenta', () => {
		expect(tieneDatosFueraDeVacacional({ ...base(), colegioProcedencia: '' })).toBe(false);
	});
});
