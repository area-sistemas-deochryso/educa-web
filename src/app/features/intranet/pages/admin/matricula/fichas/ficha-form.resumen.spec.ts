import { describe, expect, it } from 'vitest';

import { fichaVacia, personaVacia, type FichaForm, type PersonaForm } from './ficha-form.model';
import { faltantes, faltantesNecesarios, faltantesOtros, textoNecesarios, totalesDe } from './ficha-form.resumen';

const hoy = new Date(2026, 11, 2);
const regular = { vacacional: false };
const verano = { vacacional: true };
const persona = (parcial: Partial<PersonaForm> = {}): PersonaForm => ({ ...personaVacia(), ...parcial });

/** Alumno con todo lo necesario para matricular y el padre como responsable. */
const conNecesario = (parcial: Partial<FichaForm> = {}): FichaForm => ({
	...fichaVacia(hoy),
	documentoNumero: '12345678',
	nombres: 'Lucía',
	apellidoPaterno: 'Rojas',
	gradoId: 2,
	sedeId: 7,
	telefono: '999',
	familiaresActivos: { padre: true, madre: false, apoderado: false },
	padre: persona({ nombres: 'Juan', apellidoPaterno: 'Rojas', telefono: '977' }),
	responsableRoles: ['PADRE'],
	...parcial,
});

const necesarios = (f: FichaForm, o = regular) => faltantesNecesarios(f, o);
const campos = (items: { campo: string }[]) => items.map((i) => i.campo);

describe('ficha-form.resumen — necesario para matricular', () => {
	it('una ficha vacía pide, en este orden: identificar al alumno, sede, grado, un teléfono y el responsable', () => {
		const items = necesarios(fichaVacia(hoy));

		expect(campos(items)).toEqual(['documentoNumero', 'sedeId', 'gradoId', 'telefono', 'responsableRoles']);
		expect(items.find((i) => i.campo === 'responsableRoles')?.etiqueta).toContain('Con quién cuenta');
		expect(items.every((i) => i.nivel === 'necesario')).toBe(true);
	});

	it('cada dato sabe su paso y, en «Alumno», su subpestaña', () => {
		const por = Object.fromEntries(necesarios(fichaVacia(hoy)).map((i) => [i.campo, [i.paso, i.subpaso]]));

		expect(por).toEqual({
			documentoNumero: ['alumno', 'datos'],
			sedeId: ['inscripcion', null],
			gradoId: ['inscripcion', null],
			telefono: ['alumno', 'contacto'],
			responsableRoles: ['alumno', 'familia'],
		});
	});

	it('el alumno se identifica con DNI o con nombres y apellido paterno', () => {
		expect(campos(necesarios({ ...fichaVacia(hoy), nombres: 'Lucía', apellidoPaterno: 'Rojas' }))).not.toContain('nombres');
		expect(campos(necesarios({ ...fichaVacia(hoy), documentoNumero: '12345678' }))).not.toContain('documentoNumero');
		expect(campos(necesarios({ ...fichaVacia(hoy), nombres: 'Lucía' }))).toContain('apellidoPaterno');
		expect(campos(necesarios({ ...fichaVacia(hoy), apellidoPaterno: 'Rojas' }))).toContain('nombres');
	});

	it('con todo lo necesario completo no queda nada necesario', () => {
		expect(necesarios(conNecesario())).toEqual([]);
	});

	it('sede y grado se piden en el paso de inscripción', () => {
		const items = necesarios(conNecesario({ sedeId: null, gradoId: null }));

		expect(items).toEqual([
			expect.objectContaining({ paso: 'inscripcion', campo: 'sedeId' }),
			expect.objectContaining({ paso: 'inscripcion', campo: 'gradoId' }),
		]);
	});

	it('basta un teléfono de contacto: el del alumno, el de emergencia o el de un familiar', () => {
		const sinTelefono = conNecesario({ telefono: '', padre: persona({ nombres: 'Juan', correo: 'j@b.pe' }) });

		expect(campos(necesarios(sinTelefono))).toEqual(['telefono']);
		expect(necesarios({ ...sinTelefono, telefonoEmergencia: '955' })).toEqual([]);
		expect(necesarios({ ...sinTelefono, padre: persona({ telefono: '977' }) })).toEqual([]);
	});

	it('con la familia activa pero sin responsable, pide elegirlo', () => {
		const items = necesarios(conNecesario({ responsableRoles: [] }));

		expect(items).toEqual([expect.objectContaining({ campo: 'responsableRoles', etiqueta: 'Responsable económico' })]);
	});

	it('el responsable elegido necesita teléfono o correo; en el paso de esa persona', () => {
		const sinContacto = conNecesario({ padre: persona({ nombres: 'Juan', apellidoPaterno: 'Rojas' }), telefono: '999' });

		expect(necesarios(sinContacto)).toEqual([expect.objectContaining({ paso: 'padre', subpaso: null, campo: 'padre.telefono' })]);
		// El mismo dato no se pide dos veces como «otro».
		expect(faltantes(sinContacto, regular).filter((i) => i.campo === 'padre.telefono')).toHaveLength(1);
		expect(necesarios({ ...sinContacto, responsableCorreo: 'a@b.pe' })).toEqual([]);
		expect(necesarios({ ...sinContacto, padre: persona({ correo: 'j@b.pe' }) })).toEqual([]);
	});

	it('con varios responsables basta el contacto de uno; si ninguno lo tiene, se pide el del primero', () => {
		const dos = conNecesario({
			familiaresActivos: { padre: true, madre: true, apoderado: false },
			responsableRoles: ['PADRE', 'MADRE'],
			padre: persona({ nombres: 'Juan' }),
			madre: persona({ nombres: 'Rosa' }),
		});

		expect(necesarios(dos)).toEqual([expect.objectContaining({ paso: 'padre', campo: 'padre.telefono' })]);
		expect(necesarios({ ...dos, madre: persona({ nombres: 'Rosa', telefono: '988' }) })).toEqual([]);
	});
});

describe('ficha-form.resumen — otros y modo vacacional', () => {
	it('los datos que no son inmediatos quedan en «otros», cada uno con su paso', () => {
		const items = faltantesOtros(conNecesario(), regular);

		expect(items.every((i) => i.nivel === 'otro')).toBe(true);
		expect(campos(items)).toEqual(
			expect.arrayContaining(['fechaNacimiento', 'telefonoEmergencia', 'viveConRoles', 'medioPago', 'padre.documentoNumero', 'padre.ocupacion', 'responsableCorreo']),
		);
		expect(campos(items)).not.toContain('madre.telefono');
		expect(items.find((i) => i.campo === 'padre.ocupacion')?.paso).toBe('adicionales');
		expect(items.find((i) => i.campo === 'medioPago')?.paso).toBe('inscripcion');
		expect(items.find((i) => i.campo === 'viveConRoles')).toMatchObject({ paso: 'alumno', subpaso: 'familia' });
		expect(items.find((i) => i.campo === 'domicilio')).toMatchObject({ paso: 'alumno', subpaso: 'contacto' });
	});

	it('lo necesario va primero dentro de cada paso', () => {
		const items = faltantes(fichaVacia(hoy), regular).filter((i) => i.paso === 'alumno');
		const primerOtro = items.findIndex((i) => i.nivel === 'otro');

		expect(items.slice(0, primerOtro).every((i) => i.nivel === 'necesario')).toBe(true);
		expect(items.slice(primerOtro).every((i) => i.nivel === 'otro')).toBe(true);
	});

	it('el colegio de procedencia por defecto («Educa») no falta', () => {
		expect(campos(faltantes(conNecesario(), regular))).not.toContain('colegioProcedencia');
		expect(campos(faltantes(conNecesario({ colegioProcedencia: '' }), regular))).toContain('colegioProcedencia');
	});

	it('el correo de la persona no se pide como «otro» a quien ya es responsable', () => {
		const items = campos(faltantes(conNecesario(), regular));

		expect(items).not.toContain('padre.correo');
		expect(items).toContain('responsableCorreo');
	});

	it('en modo vacacional solo se pide lo de la ficha reducida', () => {
		const items = faltantes(fichaVacia(hoy), verano);

		expect(campos(items.filter((i) => i.nivel === 'necesario'))).toEqual(['documentoNumero', 'telefono', 'sedeId', 'gradoId']);
		expect(items.every((i) => i.paso === 'alumno' || i.paso === 'inscripcion')).toBe(true);
		expect(campos(items)).toEqual(expect.arrayContaining(['telefonoEmergencia', 'medioPago']));
		expect(campos(items)).not.toContain('responsableRoles');
		expect(items.some((i) => i.subpaso === 'familia')).toBe(false);
	});
});

describe('ficha-form.resumen — lo que exige matricular', () => {
	it('sin DNI (con nombres) el DNI aparece marcado como necesario para matricular', () => {
		const item = faltantes(conNecesario({ documentoNumero: '' }), regular).find((i) => i.campo === 'documentoNumero');

		expect(item).toMatchObject({ paso: 'alumno', subpaso: 'datos', nivel: 'otro', paraPromover: true });
	});

	it('con DNI pero sin nombres, los nombres quedan marcados como necesarios para matricular', () => {
		const items = faltantes(conNecesario({ nombres: '', apellidoPaterno: '' }), regular).filter((i) => i.paraPromover);

		expect(campos(items)).toEqual(['nombres', 'apellidoPaterno']);
	});

	it('un carné de extranjería no se puede matricular', () => {
		const item = faltantes(conNecesario({ documentoTipo: 'CE', documentoNumero: 'X123' }), regular).find((i) => i.paraPromover);

		expect(item).toMatchObject({ campo: 'documentoTipo' });
		expect(item?.etiqueta).toContain('no se puede matricular');
	});

	it('la ficha completa en lo exigido no marca nada para matricular', () => {
		expect(faltantes(conNecesario(), regular).some((i) => i.paraPromover)).toBe(false);
	});
});

describe('ficha-form.resumen — totales', () => {
	it('redacta cuántos datos faltan para matricular', () => {
		expect(textoNecesarios(0)).toBe('Listo para matricular');
		expect(textoNecesarios(1)).toBe('Falta 1 dato para matricular');
		expect(textoNecesarios(3)).toBe('Faltan 3 datos para matricular');
	});

	it('cuenta necesarios, otros y total', () => {
		const t = totalesDe(faltantes(fichaVacia(hoy), regular));

		expect(t.necesarios).toBe(5);
		expect(t.total).toBe(t.necesarios + t.otros);
		expect(t.texto).toBe('Faltan 5 datos para matricular');
	});
});
