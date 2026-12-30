import { describe, expect, it } from 'vitest';

import type { AdvertenciaFicha, PersonaFichaDetalle } from '@data/models';
import { diferenciasPersona, rellenarVacios, textoDeAdvertencia } from './ficha-form.diff';
import { personaVacia } from './ficha-form.model';

const guardada = (parcial: Partial<PersonaFichaDetalle> = {}): PersonaFichaDetalle => ({
	id: 7,
	documentoTipo: 'DNI',
	documentoNumero: '12345678',
	nombres: 'Mario',
	apellidoPaterno: 'Rojas',
	apellidoMaterno: 'Díaz',
	fechaNacimiento: '1980-05-20T00:00:00',
	paisNacimiento: null,
	nacionalidad: 'Peruana',
	ubigeo: null,
	domicilio: 'Av. Lima 123',
	telefono: '999111222',
	correo: 'mario@correo.pe',
	estadoCivil: 'Casado',
	religion: null,
	gradoInstruccion: null,
	ocupacion: 'Ingeniero',
	laboralCentro: null,
	laboralCargo: null,
	laboralDireccion: null,
	laboralTelefono: null,
	vive: true,
	...parcial,
});

describe('ficha-form.diff', () => {
	describe('diferenciasPersona', () => {
		it('un campo en blanco nunca cuenta como diferencia: no borra lo guardado', () => {
			expect(diferenciasPersona({ ...personaVacia(), nombres: '', correo: '   ' }, guardada())).toEqual({});
		});

		it('marca el campo que difiere y devuelve lo que está guardado', () => {
			const dif = diferenciasPersona({ ...personaVacia(), telefono: '988000111', nombres: 'Mario' }, guardada());

			expect(dif).toEqual({ telefono: '999111222' });
		});

		it('ignora espacios y mayúsculas: «MARIO » es lo mismo que «Mario»', () => {
			expect(diferenciasPersona({ ...personaVacia(), nombres: ' MARIO ' }, guardada())).toEqual({});
		});

		it('no marca un dato que el servidor no tiene (algo nuevo se agrega, no difiere)', () => {
			expect(diferenciasPersona({ ...personaVacia(), religion: 'Católica' }, guardada())).toEqual({});
		});

		it('compara también los campos nuevos: distrito y e-mail laboral', () => {
			const dif = diferenciasPersona(
				{ ...personaVacia(), distrito: 'Surco', laboralCorreo: 'otro@trabajo.pe' },
				guardada({ distrito: 'Miraflores', laboralCorreo: 'mario@trabajo.pe' }),
			);

			expect(dif).toEqual({ distrito: 'Miraflores', laboralCorreo: 'mario@trabajo.pe' });
		});

		it('compara la fecha por día y la muestra como dd/mm/aaaa', () => {
			expect(diferenciasPersona({ ...personaVacia(), fechaNacimiento: new Date(1980, 4, 20) }, guardada())).toEqual({});
			expect(diferenciasPersona({ ...personaVacia(), fechaNacimiento: new Date(1981, 0, 2) }, guardada())).toEqual({
				fechaNacimiento: '20/05/1980',
			});
		});
	});

	describe('rellenarVacios', () => {
		it('rellena solo lo que está en blanco y respeta lo escrito', () => {
			const resultado = rellenarVacios({ ...personaVacia(), documentoNumero: '12345678', telefono: '988000111' }, guardada());

			expect(resultado.nombres).toBe('Mario');
			expect(resultado.correo).toBe('mario@correo.pe');
			expect(resultado.telefono).toBe('988000111');
			expect(resultado.fechaNacimiento?.getFullYear()).toBe(1980);
		});

		it('rellena los campos nuevos (departamento, provincia, distrito y e-mail laboral) y deja en blanco los ausentes', () => {
			const g = guardada({ departamento: 'Lima', provincia: 'Lima', distrito: 'Surco', laboralCorreo: 'm@t.pe' });
			const resultado = rellenarVacios({ ...personaVacia(), distrito: 'Barranco' }, g);

			expect(resultado).toMatchObject({ departamento: 'Lima', provincia: 'Lima', distrito: 'Barranco', laboralCorreo: 'm@t.pe' });
			expect(rellenarVacios(personaVacia(), guardada()).distrito).toBe('');
		});

		it('un dato que el servidor no tiene queda en blanco, sin «null» ni «undefined»', () => {
			expect(rellenarVacios(personaVacia(), guardada()).religion).toBe('');
		});

		it('no toca el documento que se buscó', () => {
			const resultado = rellenarVacios({ ...personaVacia(), documentoTipo: 'CE', documentoNumero: '999' }, guardada());

			expect(resultado.documentoTipo).toBe('CE');
			expect(resultado.documentoNumero).toBe('999');
		});

		it('«vive» solo se rellena si estaba sin responder', () => {
			expect(rellenarVacios({ ...personaVacia(), vive: false }, guardada()).vive).toBe(false);
			expect(rellenarVacios(personaVacia(), guardada()).vive).toBe(true);
		});
	});

	describe('textoDeAdvertencia', () => {
		const base: AdvertenciaFicha = { persona: 'MADRE', campo: 'correo', valorGuardado: 'a@b.pe', valorIngresado: 'c@d.pe', actualizado: false };

		it('dice que no se cambió y qué quedó guardado', () => {
			expect(textoDeAdvertencia(base)).toBe('No se cambió correo de la madre: sigue «a@b.pe»; escribiste «c@d.pe».');
		});

		it('dice qué se actualizó cuando la persona lo confirmó', () => {
			expect(textoDeAdvertencia({ ...base, persona: 'PADRE', actualizado: true })).toBe(
				'Se actualizó correo del padre: antes «a@b.pe», ahora «c@d.pe».',
			);
		});

		it('nombra al apoderado: la advertencia de un tío o una abuela no cae en «responsable»', () => {
			expect(textoDeAdvertencia({ ...base, persona: 'APODERADO' })).toBe('No se cambió correo del apoderado: sigue «a@b.pe»; escribiste «c@d.pe».');
		});
	});
});
