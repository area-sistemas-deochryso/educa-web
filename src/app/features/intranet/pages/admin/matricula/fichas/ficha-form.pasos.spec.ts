import { describe, expect, it } from 'vitest';

import { fichaVacia, personaVacia, type FichaForm, type PersonaForm } from './ficha-form.model';
import {
	type PasoId,
	agruparPasos,
	estadoDePaso,
	estadoDeSubpaso,
	grupoDePaso,
	pasoValido,
	pasoVecino,
	pasosConEstado,
	pasosVisiblesDe,
	resumenDeFicha,
	subpasoValido,
	subpasosVisiblesDe,
} from './ficha-form.pasos';
import { faltantes } from './ficha-form.resumen';

const hoy = new Date(2026, 11, 2);
const regular = { vacacional: false };
const persona = (parcial: Partial<PersonaForm> = {}): PersonaForm => ({ ...personaVacia(), ...parcial });
const ficha = (parcial: Partial<FichaForm> = {}): FichaForm => ({ ...fichaVacia(hoy), ...parcial });
const estado = (f: FichaForm, paso: PasoId) => estadoDePaso(f, paso, faltantes(f, regular));

describe('ficha-form.pasos — visibles y grupos', () => {
	it('sin familiares: alumno, inscripción y datos adicionales', () => {
		expect(pasosVisiblesDe(ficha(), false)).toEqual(['alumno', 'inscripcion', 'adicionales']);
	});

	it('cada familiar activo en «Cuenta con» agrega su paso, en el orden del papel', () => {
		const f = ficha({ familiaresActivos: { padre: true, madre: false, apoderado: true } });

		expect(pasosVisiblesDe(f, false)).toEqual(['alumno', 'padre', 'apoderado', 'inscripcion', 'adicionales']);
	});

	it('el modo vacacional deja solo alumno e inscripción, aunque haya familiares', () => {
		const f = ficha({ familiaresActivos: { padre: true, madre: true, apoderado: true } });

		expect(pasosVisiblesDe(f, true)).toEqual(['alumno', 'inscripcion']);
	});

	it('cada paso pertenece a un grupo: personas, inscripción o datos adicionales', () => {
		expect(['alumno', 'padre', 'madre', 'apoderado'].map((p) => grupoDePaso(p as PasoId))).toEqual(['personas', 'personas', 'personas', 'personas']);
		expect(grupoDePaso('inscripcion')).toBe('inscripcion');
		expect(grupoDePaso('adicionales')).toBe('adicionales');
	});

	it('agruparPasos arma las cabeceras y omite los grupos sin pasos', () => {
		const f = ficha({ familiaresActivos: { padre: true, madre: false, apoderado: false } });

		const grupos = agruparPasos(pasosConEstado(f, regular));

		expect(grupos.map((g) => [g.grupo, g.etiqueta, g.pasos.map((p) => p.id)])).toEqual([
			['personas', 'Personas', ['alumno', 'padre']],
			['inscripcion', 'Inscripción', ['inscripcion']],
			['adicionales', 'Datos adicionales', ['adicionales']],
		]);
		expect(agruparPasos(pasosConEstado(f, { vacacional: true })).map((g) => g.grupo)).toEqual(['personas', 'inscripcion']);
	});

	it('un paso que ya no existe vuelve a «alumno»', () => {
		expect(pasoValido('madre', ['alumno', 'inscripcion', 'adicionales'])).toBe('alumno');
		expect(pasoValido('adicionales', ['alumno', 'inscripcion', 'adicionales'])).toBe('adicionales');
	});

	it('siguiente y anterior se detienen en los extremos', () => {
		const v = ['alumno', 'padre', 'adicionales'] as const;

		expect(pasoVecino('alumno', v, 1)).toBe('padre');
		expect(pasoVecino('alumno', v, -1)).toBeNull();
		expect(pasoVecino('adicionales', v, 1)).toBeNull();
		expect(pasoVecino('inscripcion', v, 1)).toBeNull();
	});
});

describe('ficha-form.pasos — subpestañas de «Alumno»', () => {
	it('son datos, familia y contacto; la ficha reducida del verano no tiene familia', () => {
		expect(subpasosVisiblesDe(false)).toEqual(['datos', 'familia', 'contacto']);
		expect(subpasosVisiblesDe(true)).toEqual(['datos', 'contacto']);
	});

	it('una subpestaña que ya no existe vuelve a «datos»', () => {
		expect(subpasoValido('familia', ['datos', 'contacto'])).toBe('datos');
		expect(subpasoValido('contacto', ['datos', 'contacto'])).toBe('contacto');
	});

	it('solo «alumno» trae subpestañas, cada una con su estado', () => {
		const pasos = pasosConEstado(ficha({ nombres: 'Lucía' }), regular);

		expect(pasos[0].subpasos.map((s) => [s.id, s.etiqueta, s.estado])).toEqual([
			['datos', 'Datos', 'incompleto'],
			['familia', 'Familia', 'vacio'],
			['contacto', 'Contacto', 'vacio'],
		]);
		expect(pasos.slice(1).every((p) => p.subpasos.length === 0)).toBe(true);
	});

	it('el estado de cada subpestaña sigue a lo que se escribe en ella', () => {
		const f = ficha({ telefono: '999', familiaresActivos: { padre: true, madre: false, apoderado: false } });
		const faltan = faltantes(f, regular);

		expect(estadoDeSubpaso(f, 'contacto', faltan)).toBe('incompleto');
		expect(estadoDeSubpaso(f, 'familia', faltan)).toBe('incompleto');
		expect(estadoDeSubpaso(ficha(), 'datos', faltantes(ficha(), regular))).toBe('vacio');
	});

	it('una subpestaña sin pendientes está completa', () => {
		const f = ficha({
			telefono: '999', domicilio: 'Av. Lima 1', preguntarPor: 'Papá',
			familiaresActivos: { padre: true, madre: false, apoderado: false }, viveConRoles: ['PADRE'], responsableRoles: ['PADRE'], responsableCorreo: 'a@b.pe',
			padre: persona({ telefono: '977' }),
		});

		expect(estadoDeSubpaso(f, 'contacto', faltantes(f, regular))).toBe('completo');
		expect(estadoDeSubpaso(f, 'familia', faltantes(f, regular))).toBe('completo');
	});
});

describe('ficha-form.pasos — estado', () => {
	it('un paso sin datos está vacío; con algo, incompleto', () => {
		expect(estado(ficha(), 'alumno')).toBe('vacio');
		expect(estado(ficha({ nombres: 'Lucía' }), 'alumno')).toBe('incompleto');
	});

	it('los valores por defecto (fecha de hoy, año, país Perú) no cuentan como datos', () => {
		expect(estado(ficha(), 'inscripcion')).toBe('vacio');
		expect(estado(ficha(), 'alumno')).toBe('vacio');
		expect(estado(ficha(), 'adicionales')).toBe('vacio');
	});

	it('elegir sede, grado o tipo de verano cuenta como datos de inscripción', () => {
		expect(estado(ficha({ sedeId: 3 }), 'inscripcion')).toBe('incompleto');
		expect(estado(ficha({ tipoVerano: 'ADELANTO' }), 'inscripcion')).toBe('incompleto');
	});

	it('un país distinto de Perú cuenta como dato del alumno; Perú / peruano no', () => {
		expect(estado(ficha({ paisNacimiento: 'Colombia', nacionalidad: 'colombiano' }), 'alumno')).toBe('incompleto');
	});

	it('un familiar recién activado está vacío; con un dato, incompleto; con todo, completo', () => {
		const activo = { padre: true, madre: false, apoderado: false };
		expect(estado(ficha({ familiaresActivos: activo }), 'padre')).toBe('vacio');
		expect(estado(ficha({ familiaresActivos: activo, padre: persona({ nombres: 'Juan' }) }), 'padre')).toBe('incompleto');

		const completo = persona({ documentoNumero: '40111222', nombres: 'Juan', apellidoPaterno: 'Rojas', telefono: '977', correo: 'j@b.pe' });
		expect(estado(ficha({ familiaresActivos: activo, padre: completo }), 'padre')).toBe('completo');
	});

	it('inscripción queda completa con grado, método de pago y colegio de procedencia (la sede es opcional)', () => {
		expect(estado(ficha({ medioPago: 'YAPE', gradoId: 2, colegioProcedencia: 'Educa' }), 'inscripcion')).toBe('completo');
	});

	it('pasosConEstado lista los pasos visibles con su grupo y su estado', () => {
		const pasos = pasosConEstado(ficha({ nombres: 'Lucía' }), regular);

		expect(pasos.map((p) => [p.id, p.grupo, p.estado])).toEqual([
			['alumno', 'personas', 'incompleto'],
			['inscripcion', 'inscripcion', 'vacio'],
			['adicionales', 'adicionales', 'vacio'],
		]);
		expect(pasos[0].etiqueta).toBe('Alumno');
		expect(pasos[2].etiqueta).toBe('Datos adicionales');
	});
});

describe('ficha-form.pasos — resumen agrupado', () => {
	it('agrupa por paso visible con totales, lo necesario y el siguiente dato necesario', () => {
		const r = resumenDeFicha(ficha(), regular);

		expect(r.grupos.map((g) => g.paso)).toEqual(['alumno', 'inscripcion', 'adicionales']);
		expect(r.grupos[0]).toMatchObject({ etiqueta: 'Alumno', necesarios: 3 });
		expect(r.grupos[1]).toMatchObject({ etiqueta: 'Inscripción', necesarios: 1 });
		expect(r.totales.texto).toBe('Faltan 4 datos para matricular');
		expect(r.totales.total).toBe(r.grupos.reduce((n, g) => n + g.items.length, 0));
		expect(r.necesarios.map((i) => i.campo)).toEqual(['documentoNumero', 'gradoId', 'telefono', 'responsableRoles']);
		expect(r.otros.every((i) => i.nivel === 'otro')).toBe(true);
		expect(r.necesarios.length + r.otros.length).toBe(r.totales.total);
		expect(r.siguienteNecesario?.campo).toBe('documentoNumero');
	});

	it('sin necesarios pendientes no hay siguiente dato necesario', () => {
		const f = ficha({
			documentoNumero: '12345678', gradoId: 1, sedeId: 1, telefono: '999',
			familiaresActivos: { padre: true, madre: false, apoderado: false }, responsableRoles: ['PADRE'], padre: persona({ telefono: '977' }),
		});

		const r = resumenDeFicha(f, regular);

		expect(r.totales.necesarios).toBe(0);
		expect(r.necesarios).toEqual([]);
		expect(r.siguienteNecesario).toBeNull();
		expect(r.otros.length).toBeGreaterThan(0);
	});

	it('en modo vacacional solo hay grupos de alumno e inscripción', () => {
		const r = resumenDeFicha(ficha(), { vacacional: true });

		expect(r.grupos.map((g) => g.paso)).toEqual(['alumno', 'inscripcion']);
		expect(r.totales.necesarios).toBe(3);
	});
});
