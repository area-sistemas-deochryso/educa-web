import { describe, expect, it } from 'vitest';

import { fichaVacia, personaVacia, type FichaForm, type PersonaForm } from './ficha-form.model';
import { type PasoId, estadoDePaso, pasoValido, pasoVecino, pasosConEstado, pasosVisiblesDe, resumenDeFicha } from './ficha-form.pasos';
import { faltantes } from './ficha-form.resumen';

const hoy = new Date(2026, 11, 2);
const regular = { vacacional: false };
const persona = (parcial: Partial<PersonaForm> = {}): PersonaForm => ({ ...personaVacia(), ...parcial });
const ficha = (parcial: Partial<FichaForm> = {}): FichaForm => ({ ...fichaVacia(hoy), ...parcial });
const estado = (f: FichaForm, paso: PasoId) => estadoDePaso(f, paso, faltantes(f, regular));

describe('ficha-form.pasos — visibles', () => {
	it('sin familiares: alumno, inscripción y más datos', () => {
		expect(pasosVisiblesDe(ficha(), false)).toEqual(['alumno', 'inscripcion', 'mas']);
	});

	it('cada familiar activo en «Cuenta con» agrega su paso, en el orden del papel', () => {
		const f = ficha({ familiaresActivos: { padre: true, madre: false, apoderado: true } });

		expect(pasosVisiblesDe(f, false)).toEqual(['alumno', 'padre', 'apoderado', 'inscripcion', 'mas']);
	});

	it('el modo vacacional deja solo alumno e inscripción, aunque haya familiares', () => {
		const f = ficha({ familiaresActivos: { padre: true, madre: true, apoderado: true } });

		expect(pasosVisiblesDe(f, true)).toEqual(['alumno', 'inscripcion']);
	});

	it('un paso que ya no existe vuelve a «alumno»', () => {
		expect(pasoValido('madre', ['alumno', 'inscripcion', 'mas'])).toBe('alumno');
		expect(pasoValido('mas', ['alumno', 'inscripcion', 'mas'])).toBe('mas');
	});

	it('siguiente y anterior se detienen en los extremos', () => {
		const v = ['alumno', 'padre', 'mas'] as const;

		expect(pasoVecino('alumno', v, 1)).toBe('padre');
		expect(pasoVecino('alumno', v, -1)).toBeNull();
		expect(pasoVecino('mas', v, 1)).toBeNull();
		expect(pasoVecino('inscripcion', v, 1)).toBeNull();
	});
});

describe('ficha-form.pasos — estado', () => {
	it('un paso sin datos está vacío; con algo, incompleto', () => {
		expect(estado(ficha(), 'alumno')).toBe('vacio');
		expect(estado(ficha({ nombres: 'Lucía' }), 'alumno')).toBe('incompleto');
	});

	it('los valores por defecto (fecha de hoy, «Educa», año) no cuentan como datos', () => {
		expect(estado(ficha(), 'inscripcion')).toBe('vacio');
		expect(estado(ficha(), 'mas')).toBe('vacio');
	});

	it('un familiar recién activado está vacío; con un dato, incompleto; con todo, completo', () => {
		const activo = { padre: true, madre: false, apoderado: false };
		expect(estado(ficha({ familiaresActivos: activo }), 'padre')).toBe('vacio');
		expect(estado(ficha({ familiaresActivos: activo, padre: persona({ nombres: 'Juan' }) }), 'padre')).toBe('incompleto');

		const completo = persona({ documentoNumero: '40111222', nombres: 'Juan', apellidoPaterno: 'Rojas', telefono: '977', correo: 'j@b.pe' });
		expect(estado(ficha({ familiaresActivos: activo, padre: completo }), 'padre')).toBe('completo');
	});

	it('inscripción queda completa al elegir el método de pago', () => {
		expect(estado(ficha({ medioPago: 'YAPE' }), 'inscripcion')).toBe('completo');
	});

	it('pasosConEstado lista los pasos visibles con su estado', () => {
		const pasos = pasosConEstado(ficha({ nombres: 'Lucía' }), regular);

		expect(pasos.map((p) => [p.id, p.estado])).toEqual([
			['alumno', 'incompleto'],
			['inscripcion', 'vacio'],
			['mas', 'vacio'],
		]);
		expect(pasos[0].etiqueta).toBe('Alumno');
	});
});

describe('ficha-form.pasos — resumen agrupado', () => {
	it('agrupa por paso visible con totales y el siguiente esencial', () => {
		const r = resumenDeFicha(ficha(), regular);

		expect(r.grupos.map((g) => g.paso)).toEqual(['alumno', 'inscripcion', 'mas']);
		expect(r.grupos[0]).toMatchObject({ etiqueta: 'Alumno', esenciales: 5 });
		expect(r.totales.texto).toBe('Faltan 5 esenciales');
		expect(r.totales.total).toBe(r.grupos.reduce((n, g) => n + g.items.length, 0));
		expect(r.siguienteEsencial?.campo).toBe('documentoNumero');
	});

	it('sin esenciales pendientes no hay siguiente esencial', () => {
		const f = ficha({
			documentoNumero: '12345678', gradoId: 1, sedeId: 1, telefono: '999',
			familiaresActivos: { padre: true, madre: false, apoderado: false }, responsableRol: 'PADRE', padre: persona({ telefono: '977' }),
		});

		const r = resumenDeFicha(f, regular);

		expect(r.totales.esenciales).toBe(0);
		expect(r.siguienteEsencial).toBeNull();
	});

	it('en modo vacacional solo hay grupos de alumno e inscripción', () => {
		const r = resumenDeFicha(ficha(), { vacacional: true });

		expect(r.grupos.map((g) => g.paso)).toEqual(['alumno', 'inscripcion']);
		expect(r.totales.esenciales).toBe(4);
	});
});
