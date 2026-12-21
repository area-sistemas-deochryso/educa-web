import { describe, expect, it } from 'vitest';

import { fichaDesdeDetalle, fichaVacia, fechaDesdeIso, personaVacia } from './ficha-form.model';
import { fechaAIso, fichaAPayload, personaAPayload, personaTieneDatos } from './ficha-form.payload';
import type { FichaDetalle } from '@data/models';

const hoy = new Date(2026, 11, 2);

describe('ficha-form.payload', () => {
	describe('fechas', () => {
		it('convierte a ISO con los componentes locales, sin correr el día por UTC', () => {
			expect(fechaAIso(new Date(2015, 2, 9, 23, 30))).toBe('2015-03-09');
			expect(fechaAIso(new Date(2015, 11, 31, 0, 5))).toBe('2015-12-31');
		});

		it('devuelve null sin fecha o con una fecha inválida', () => {
			expect(fechaAIso(null)).toBeNull();
			expect(fechaAIso(new Date('x'))).toBeNull();
		});

		it('lee la fecha del servidor como fecha local (sin hora ni zona)', () => {
			const fecha = fechaDesdeIso('2015-03-09T00:00:00');

			expect([fecha?.getFullYear(), fecha?.getMonth(), fecha?.getDate()]).toEqual([2015, 2, 9]);
			expect(fechaDesdeIso(null)).toBeNull();
			expect(fechaDesdeIso('basura')).toBeNull();
		});
	});

	describe('personaTieneDatos', () => {
		it('un bloque recién creado no tiene datos, aunque traiga el tipo de documento por defecto', () => {
			expect(personaTieneDatos(personaVacia())).toBe(false);
		});

		it('«vive» solo no cuenta como dato', () => {
			expect(personaTieneDatos({ ...personaVacia(), vive: false })).toBe(false);
			expect(personaTieneDatos({ ...personaVacia(), vive: true })).toBe(false);
		});

		it('un campo en blanco con espacios no cuenta', () => {
			expect(personaTieneDatos({ ...personaVacia(), nombres: '   ' })).toBe(false);
		});

		it('cualquier dato real sí cuenta', () => {
			expect(personaTieneDatos({ ...personaVacia(), nombres: 'Mario' })).toBe(true);
			expect(personaTieneDatos({ ...personaVacia(), documentoNumero: '1234' })).toBe(true);
			expect(personaTieneDatos({ ...personaVacia(), fechaNacimiento: new Date(1980, 0, 1) })).toBe(true);
		});
	});

	describe('personaAPayload', () => {
		it('manda null cuando el bloque no tiene datos (desvincula en el PUT)', () => {
			expect(personaAPayload({ ...personaVacia(), vive: false })).toBeNull();
		});

		it('recorta los textos y manda null por cada campo en blanco', () => {
			const payload = personaAPayload({ ...personaVacia(), nombres: '  Mario ', apellidoPaterno: 'Rojas', correo: '  ' });

			expect(payload?.nombres).toBe('Mario');
			expect(payload?.correo).toBeNull();
			expect(payload?.apellidoMaterno).toBeNull();
		});

		it('quita espacios del documento y manda el tipo solo si hay número', () => {
			const con = personaAPayload({ ...personaVacia(), nombres: 'A', documentoTipo: 'CE', documentoNumero: ' 00 123 ' });
			const sin = personaAPayload({ ...personaVacia(), nombres: 'A', documentoTipo: 'CE', documentoNumero: '' });

			expect(con?.documentoNumero).toBe('00123');
			expect(con?.documentoTipo).toBe('CE');
			expect(sin?.documentoNumero).toBeNull();
			expect(sin?.documentoTipo).toBeNull();
		});

		it('lleva «confirmarActualizacion» tal como está', () => {
			expect(personaAPayload({ ...personaVacia(), nombres: 'A', confirmarActualizacion: true })?.confirmarActualizacion).toBe(true);
		});
	});

	describe('fichaAPayload', () => {
		it('una ficha nueva trae el año siguiente y todo lo demás vacío', () => {
			const payload = fichaAPayload(fichaVacia(hoy), null);

			expect(payload.anio).toBe(2027);
			expect(payload.padre).toBeNull();
			expect(payload.madre).toBeNull();
			expect(payload.responsable).toBeNull();
			expect(payload.documentoTipo).toBeNull();
			expect(payload.rowVersion).toBeNull();
		});

		it('lleva el rowVersion recibido para el PUT', () => {
			expect(fichaAPayload(fichaVacia(hoy), 'AAAB').rowVersion).toBe('AAAB');
		});

		it('descarta el detalle de necesidad especial y el grado de hermanos si la casilla está apagada', () => {
			const f = { ...fichaVacia(hoy), necesidadEspecialDetalle: 'Asma', hermanosGrado: '3.º' };

			const payload = fichaAPayload(f, null);

			expect(payload.necesidadEspecialDetalle).toBeNull();
			expect(payload.hermanosGrado).toBeNull();
			expect(fichaAPayload({ ...f, tieneNecesidadEspecial: true, tieneHermanos: true }, null).necesidadEspecialDetalle).toBe('Asma');
			expect(fichaAPayload({ ...f, tieneNecesidadEspecial: true, tieneHermanos: true }, null).hermanosGrado).toBe('3.º');
		});

		it('el responsable «otro» solo viaja con ese rol', () => {
			const otro = { ...personaVacia(), nombres: 'Tía', apellidoPaterno: 'Luna' };
			const comoPadre = fichaAPayload({ ...fichaVacia(hoy), responsableRol: 'PADRE', responsable: otro }, null);
			const comoOtro = fichaAPayload({ ...fichaVacia(hoy), responsableRol: 'OTRO', responsable: otro }, null);

			expect(comoPadre.responsable).toBeNull();
			expect(comoOtro.responsable?.nombres).toBe('Tía');
		});
	});

	describe('campos de la ficha en papel (F14)', () => {
		it('la persona manda departamento, provincia, distrito y e-mail laboral recortados, y null si están en blanco', () => {
			const payload = personaAPayload({
				...personaVacia(), nombres: 'A', departamento: ' Lima ', provincia: 'Lima', distrito: '', laboralCorreo: ' a@trabajo.pe ',
			});

			expect(payload).toMatchObject({ departamento: 'Lima', provincia: 'Lima', distrito: null, laboralCorreo: 'a@trabajo.pe' });
		});

		it('un bloque con solo el distrito ya cuenta como persona con datos', () => {
			expect(personaTieneDatos({ ...personaVacia(), distrito: 'Miraflores' })).toBe(true);
		});

		it('el postulante manda teléfonos, «preguntar por» y domicilio completo', () => {
			const payload = fichaAPayload(
				{
					...fichaVacia(hoy), telefono: ' 999 ', telefonoEmergencia: '988', preguntarPor: ' Tía Rosa ',
					departamento: 'Lima', provincia: 'Lima', distrito: 'Surco',
				},
				null,
			);

			expect(payload).toMatchObject({
				telefono: '999', telefonoEmergencia: '988', preguntarPor: 'Tía Rosa', departamento: 'Lima', provincia: 'Lima', distrito: 'Surco',
			});
			expect(fichaAPayload(fichaVacia(hoy), null)).toMatchObject({ telefono: null, telefonoEmergencia: null, preguntarPor: null, distrito: null });
		});

		it('el ubigeo ya no se muestra pero se conserva al guardar (ida y vuelta)', () => {
			const detalle = {
				id: 5, anio: 2027, situacion: 'EN_PROCESO', nombres: 'Lucía', apellidoPaterno: 'Rojas', ubigeo: '150101',
				telefono: '999', distrito: 'Lima', padre: { id: 1, nombres: 'Mario', apellidoPaterno: 'Rojas', ubigeo: '150140', laboralCorreo: 'm@t.pe', vive: true },
				tieneNecesidadEspecial: false, tieneHermanos: false, rowVersion: 'AAAC',
			} as unknown as FichaDetalle;

			const payload = fichaAPayload(fichaDesdeDetalle(detalle), detalle.rowVersion);

			expect(payload).toMatchObject({ ubigeo: '150101', telefono: '999', distrito: 'Lima' });
			expect(payload.padre).toMatchObject({ ubigeo: '150140', laboralCorreo: 'm@t.pe' });
		});
	});

	describe('ida y vuelta con el detalle del servidor', () => {
		it('lo leído se vuelve a mandar igual (no pierde ni inventa datos)', () => {
			const detalle = {
				id: 5, anio: 2027, situacion: 'EN_PROCESO', nombres: 'Lucía', apellidoPaterno: 'Rojas', apellidoMaterno: null,
				documentoTipo: 'CE', documentoNumero: '001234', fechaNacimiento: '2015-03-09T00:00:00', sexo: 'F',
				paisNacimiento: null, nacionalidad: null, ubigeo: null, domicilio: null, gradoId: 2, grado: 'Segundo', viveCon: 'Ambos',
				tieneNecesidadEspecial: false, necesidadEspecialDetalle: null, colegioProcedencia: null, tieneHermanos: true, hermanosGrado: '5.º',
				padre: null, madre: null, responsableRol: null, responsable: null, responsableCorreo: 'a@b.pe',
				usuarioReg: 'x', fechaReg: '2026-12-02T10:00:00', usuarioMod: null, fechaMod: null, rowVersion: 'AAAC', hermanosSugeridos: [],
			} as unknown as FichaDetalle;

			const payload = fichaAPayload(fichaDesdeDetalle(detalle), detalle.rowVersion);

			expect(payload).toMatchObject({
				anio: 2027, nombres: 'Lucía', apellidoPaterno: 'Rojas', documentoTipo: 'CE', documentoNumero: '001234',
				fechaNacimiento: '2015-03-09', sexo: 'F', gradoId: 2, viveCon: 'Ambos', tieneHermanos: true, hermanosGrado: '5.º',
				responsableCorreo: 'a@b.pe', rowVersion: 'AAAC', padre: null, madre: null,
			});
		});
	});
});
