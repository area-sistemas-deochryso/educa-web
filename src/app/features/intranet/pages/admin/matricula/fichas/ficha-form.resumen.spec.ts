import { describe, expect, it } from 'vitest';

import { fichaVacia, personaVacia, type FichaForm, type PersonaForm } from './ficha-form.model';
import { faltantes, textoEsenciales, totalesDe } from './ficha-form.resumen';

const hoy = new Date(2026, 11, 2);
const regular = { vacacional: false };
const verano = { vacacional: true };
const persona = (parcial: Partial<PersonaForm> = {}): PersonaForm => ({ ...personaVacia(), ...parcial });

/** Alumno con todo lo esencial y el padre como responsable. */
const conEsencial = (parcial: Partial<FichaForm> = {}): FichaForm => ({
	...fichaVacia(hoy),
	documentoNumero: '12345678',
	nombres: 'Lucía',
	apellidoPaterno: 'Rojas',
	gradoId: 2,
	sedeId: 7,
	telefono: '999',
	familiaresActivos: { padre: true, madre: false, apoderado: false },
	padre: persona({ nombres: 'Juan', apellidoPaterno: 'Rojas', telefono: '977' }),
	responsableRol: 'PADRE',
	...parcial,
});

const esenciales = (f: FichaForm, o = regular) => faltantes(f, o).filter((i) => i.nivel === 'esencial');
const campos = (items: { campo: string }[]) => items.map((i) => i.campo);

describe('ficha-form.resumen — esenciales', () => {
	it('una ficha vacía pide identificar al alumno, grado, sede, teléfono y responsable', () => {
		const items = esenciales(fichaVacia(hoy));

		expect(campos(items)).toEqual(['documentoNumero', 'gradoId', 'sedeId', 'telefono', 'responsableRol']);
		expect(items.every((i) => i.paso === 'alumno')).toBe(true);
		expect(items.find((i) => i.campo === 'responsableRol')?.etiqueta).toContain('Con quién cuenta');
	});

	it('el alumno se identifica con DNI o con nombres y apellido paterno', () => {
		expect(campos(esenciales({ ...fichaVacia(hoy), nombres: 'Lucía', apellidoPaterno: 'Rojas' }))).not.toContain('nombres');
		expect(campos(esenciales({ ...fichaVacia(hoy), documentoNumero: '12345678' }))).not.toContain('documentoNumero');
		expect(campos(esenciales({ ...fichaVacia(hoy), nombres: 'Lucía' }))).toContain('apellidoPaterno');
		expect(campos(esenciales({ ...fichaVacia(hoy), apellidoPaterno: 'Rojas' }))).toContain('nombres');
	});

	it('con lo esencial completo no queda ningún esencial', () => {
		expect(esenciales(conEsencial())).toEqual([]);
	});

	it('con la familia activa pero sin responsable, pide elegirlo', () => {
		const items = esenciales(conEsencial({ responsableRol: null }));

		expect(items).toEqual([expect.objectContaining({ campo: 'responsableRol', etiqueta: 'Responsable económico' })]);
	});

	it('el responsable elegido necesita teléfono o correo; en el paso de esa persona', () => {
		const sinContacto = conEsencial({ padre: persona({ nombres: 'Juan', apellidoPaterno: 'Rojas' }) });

		expect(esenciales(sinContacto)).toEqual([expect.objectContaining({ paso: 'padre', campo: 'padre.telefono' })]);
		// El mismo dato no se pide dos veces como «después».
		expect(faltantes(sinContacto, regular).filter((i) => i.campo === 'padre.telefono')).toHaveLength(1);
		expect(esenciales({ ...sinContacto, responsableCorreo: 'a@b.pe' })).toEqual([]);
		expect(esenciales({ ...sinContacto, padre: persona({ correo: 'j@b.pe' }) })).toEqual([]);
	});
});

describe('ficha-form.resumen — después y modo vacacional', () => {
	it('lo esencial va primero dentro de cada paso', () => {
		const items = faltantes(fichaVacia(hoy), regular).filter((i) => i.paso === 'alumno');
		const primerDespues = items.findIndex((i) => i.nivel === 'despues');

		expect(items.slice(0, primerDespues).every((i) => i.nivel === 'esencial')).toBe(true);
		expect(items.slice(primerDespues).every((i) => i.nivel === 'despues')).toBe(true);
	});

	it('pide el resto relevante: nacimiento, teléfono de emergencia, método de pago, datos de los familiares activos', () => {
		const items = campos(faltantes(conEsencial(), regular));

		expect(items).toEqual(
			expect.arrayContaining(['fechaNacimiento', 'telefonoEmergencia', 'viveConRol', 'medioPago', 'padre.documentoNumero', 'padre.ocupacion', 'responsableCorreo']),
		);
		expect(items).not.toContain('madre.telefono');
	});

	it('el colegio de procedencia por defecto («Educa») no falta', () => {
		expect(campos(faltantes(conEsencial(), regular))).not.toContain('colegioProcedencia');
	});

	it('en modo vacacional solo se pide lo de la ficha reducida', () => {
		const items = faltantes(fichaVacia(hoy), verano);

		expect(campos(items.filter((i) => i.nivel === 'esencial'))).toEqual(['documentoNumero', 'gradoId', 'sedeId', 'telefono']);
		expect(items.every((i) => i.paso === 'alumno' || i.paso === 'inscripcion')).toBe(true);
		expect(campos(items)).toEqual(expect.arrayContaining(['telefonoEmergencia', 'medioPago']));
		expect(campos(items)).not.toContain('responsableRol');
	});
});

describe('ficha-form.resumen — lo que exige matricular', () => {
	it('sin DNI (con nombres) el DNI aparece marcado como necesario para matricular', () => {
		const item = faltantes(conEsencial({ documentoNumero: '' }), regular).find((i) => i.campo === 'documentoNumero');

		expect(item).toMatchObject({ paso: 'alumno', nivel: 'despues', paraPromover: true });
	});

	it('con DNI pero sin nombres, los nombres quedan marcados como necesarios para matricular', () => {
		const items = faltantes(conEsencial({ nombres: '', apellidoPaterno: '' }), regular).filter((i) => i.paraPromover);

		expect(campos(items)).toEqual(['nombres', 'apellidoPaterno']);
	});

	it('un carné de extranjería no se puede matricular', () => {
		const item = faltantes(conEsencial({ documentoTipo: 'CE', documentoNumero: 'X123' }), regular).find((i) => i.paraPromover);

		expect(item).toMatchObject({ campo: 'documentoTipo' });
		expect(item?.etiqueta).toContain('no se puede matricular');
	});

	it('la ficha completa en lo exigido no marca nada para matricular', () => {
		expect(faltantes(conEsencial(), regular).some((i) => i.paraPromover)).toBe(false);
	});
});

describe('ficha-form.resumen — totales', () => {
	it('redacta cuántos esenciales faltan', () => {
		expect(textoEsenciales(0)).toBe('Lo esencial está completo');
		expect(textoEsenciales(1)).toBe('Falta 1 esencial');
		expect(textoEsenciales(3)).toBe('Faltan 3 esenciales');
	});

	it('cuenta esenciales, después y total', () => {
		const t = totalesDe(faltantes(fichaVacia(hoy), regular));

		expect(t.esenciales).toBe(5);
		expect(t.total).toBe(t.esenciales + t.despues);
		expect(t.texto).toBe('Faltan 5 esenciales');
	});
});
