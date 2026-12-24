import { describe, expect, it } from 'vitest';

import type { VistaPreviaGeneracion } from '@data/models';
import {
	armarPayloadAlumno,
	avisoSinCargo,
	cargosTexto,
	debeOfrecerMatricula,
	hayAlgoQueCrear,
	hayImportes,
	importeVisible,
	motivoSinCargos,
	nombreSinComa,
	resultadoOferta,
	resumenOferta,
} from './matricula-oferta.logic';

const vp = (parcial: Partial<VistaPreviaGeneracion>): VistaPreviaGeneracion => ({
	anio: 2027,
	aCrear: 0,
	yaExisten: 0,
	nacenSinDato: 0,
	nacenConfirmados: 0,
	matriculados: 1,
	porConcepto: [],
	omitidos: [],
	...parcial,
});

describe('armarPayloadAlumno', () => {
	it('lleva año, alumno y la marca de alumno nuevo tal cual', () => {
		expect(armarPayloadAlumno(2027, 15, true)).toEqual({ anio: 2027, estudianteId: 15, esNuevo: true });
		expect(armarPayloadAlumno(2027, 15, false).esNuevo).toBe(false);
	});
});

describe('hayAlgoQueCrear', () => {
	it('solo con cargos por crear en una vista previa calculada', () => {
		expect(hayAlgoQueCrear(null)).toBe(false);
		expect(hayAlgoQueCrear(vp({ aCrear: 0 }))).toBe(false);
		expect(hayAlgoQueCrear(vp({ aCrear: 2 }))).toBe(true);
	});
});

describe('motivoSinCargos', () => {
	it('no hay motivo si hay cargos por crear ni vista previa', () => {
		expect(motivoSinCargos(null)).toBeNull();
		expect(motivoSinCargos(vp({ aCrear: 1 }))).toBeNull();
	});

	it('cita el motivo del BE cuando se omite (sin parámetros, sin monto, sin salón del año)', () => {
		const sinParametros = motivoSinCargos(vp({ omitidos: [{ motivo: 'SIN_PARAMETROS', concepto: null, cantidad: 1 }] }));
		expect(sinParametros).toContain('parámetros');
		expect(motivoSinCargos(vp({ omitidos: [{ motivo: 'SIN_MONTO', concepto: 'MATRICULA', cantidad: 1 }] }))).toContain('Sin monto');
		expect(motivoSinCargos(vp({ omitidos: [{ motivo: 'ALUMNO_NO_MATRICULADO', concepto: null, cantidad: 1 }] }))).toContain('matrícula activa');
	});

	it('repetir la operación no es un problema: dice que ya existe (idempotencia)', () => {
		expect(motivoSinCargos(vp({ yaExisten: 2 }))).toContain('ya tiene sus cargos');
	});

	it('sin cargos, sin omitidos y sin existentes, da un motivo genérico', () => {
		expect(motivoSinCargos(vp({}))).toContain('No hay cargos');
	});
});

describe('textos', () => {
	it('cargosTexto singulariza', () => {
		expect(cargosTexto(1)).toBe('1 cargo');
		expect(cargosTexto(2)).toBe('2 cargos');
	});

	it('resumenOferta cuenta lo que se crea y lo que ya existía', () => {
		expect(resumenOferta(vp({ aCrear: 2 }))).toBe('Se crearán 2 cargos.');
		expect(resumenOferta(vp({ aCrear: 1, yaExisten: 1 }))).toBe('Se creará 1 cargo (1 ya existía).');
		expect(resumenOferta(vp({ aCrear: 1 }))).toBe('Se creará 1 cargo.');
		expect(resumenOferta(vp({ aCrear: 0 }))).toBe('No se crea ningún cargo nuevo.');
	});

	it('avisoSinCargo nombra al alumno y dónde resolverlo', () => {
		const texto = avisoSinCargo('Pérez, Ana');
		expect(texto).toContain('Pérez, Ana');
		expect(texto).toContain('Matrícula y cargos');
	});
});

describe('debeOfrecerMatricula', () => {
	it('solo un Estudiante con salón y permiso de pagos', () => {
		expect(debeOfrecerMatricula('Estudiante', 7, true)).toBe(true);
		expect(debeOfrecerMatricula('Estudiante', 7, false)).toBe(false);
		expect(debeOfrecerMatricula('Estudiante', undefined, true)).toBe(false);
		expect(debeOfrecerMatricula('Estudiante', null, true)).toBe(false);
		expect(debeOfrecerMatricula('Profesor', 7, true)).toBe(false);
		expect(debeOfrecerMatricula(undefined, 7, true)).toBe(false);
	});
});

describe('resultadoOferta / nombreSinComa', () => {
	it('nombra los conceptos creados y omite «ya existían» cuando son 0', () => {
		expect(resultadoOferta({ anio: 2027, creados: 2, yaExisten: 0 }, ['MATRICULA', 'INSCRIPCION'])).toBe(
			'Listo: se crearon 2 cargos (Matrícula e Inscripción).',
		);
		expect(resultadoOferta({ anio: 2027, creados: 1, yaExisten: 1 }, ['MATRICULA'])).toBe(
			'Listo: se creó 1 cargo (Matrícula). 1 ya existía.',
		);
	});

	it('el nombre se ve igual venga con coma o sin ella', () => {
		expect(nombreSinComa('PÉREZ SOTO, ANA')).toBe('PÉREZ SOTO ANA');
		expect(nombreSinComa('PÉREZ SOTO ANA')).toBe('PÉREZ SOTO ANA');
	});
});


describe('importeVisible', () => {
	const fila = { concepto: 'MATRICULA', aCrear: 1, yaExisten: 0 };

	it('muestra en soles el importe base de lo que se va a crear', () => {
		expect(importeVisible({ ...fila, importeBase: 320 })?.replace(/\s/g, ' ')).toBe('S/ 320.00');
	});

	it('sin dato no muestra nada, nunca «S/ 0.00»: ni con null ni con un BE que aún no lo envía', () => {
		expect(importeVisible({ ...fila, importeBase: null })).toBeNull();
		expect(importeVisible(fila)).toBeNull();
		expect(hayImportes(vp({ porConcepto: [fila, { ...fila, importeBase: null }] }))).toBe(false);
	});

	it('en lo que ya existe no muestra el monto vigente: puede no ser el del cargo creado', () => {
		expect(importeVisible({ ...fila, aCrear: 0, yaExisten: 1, importeBase: 320 })).toBeNull();
	});
});
