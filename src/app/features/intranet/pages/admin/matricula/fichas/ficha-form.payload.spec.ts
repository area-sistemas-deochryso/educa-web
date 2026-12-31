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

		it('el bloque «responsable» legado ya no se manda: el formulario nuevo usa apoderado', () => {
			const payload = fichaAPayload({ ...fichaVacia(hoy), responsableRoles: ['PADRE'] }, null);

			expect(payload.responsable).toBeNull();
		});

		it('solo viajan los familiares activos; uno desactivado se manda null aunque conserve datos en pantalla', () => {
			const padre = { ...personaVacia(), nombres: 'Mario', apellidoPaterno: 'Rojas' };
			const madre = { ...personaVacia(), nombres: 'Rosa', apellidoPaterno: 'Díaz' };
			const f = { ...fichaVacia(hoy), padre, madre, familiaresActivos: { padre: true, madre: false, apoderado: false } };

			const payload = fichaAPayload(f, null);

			expect(payload.padre?.nombres).toBe('Mario');
			expect(payload.madre).toBeNull();
			expect(payload.apoderado).toBeNull();
		});

		it('el apoderado viaja con su parentesco recortado', () => {
			const apoderado = { ...personaVacia(), nombres: 'Ana', apellidoPaterno: 'Luna', telefono: '999' };
			const f = { ...fichaVacia(hoy), apoderado, apoderadoParentesco: '  tía ', familiaresActivos: { padre: false, madre: false, apoderado: true } };

			const payload = fichaAPayload(f, null);

			expect(payload.apoderado).toMatchObject({ nombres: 'Ana', telefono: '999' });
			expect(payload.apoderadoParentesco).toBe('tía');
		});

		it('el parentesco no viaja sin apoderado con datos', () => {
			const f = { ...fichaVacia(hoy), apoderadoParentesco: 'tía', familiaresActivos: { padre: false, madre: false, apoderado: true } };

			expect(fichaAPayload(f, null)).toMatchObject({ apoderado: null, apoderadoParentesco: null });
			expect(fichaAPayload({ ...f, familiaresActivos: { padre: false, madre: false, apoderado: false } }, null).apoderadoParentesco).toBeNull();
		});

		it('el responsable APODERADO viaja solo si el apoderado está activo', () => {
			const apoderado = { ...personaVacia(), nombres: 'Ana', apellidoPaterno: 'Luna' };
			const activo = { ...fichaVacia(hoy), apoderado, responsableRoles: ['APODERADO' as const], familiaresActivos: { padre: false, madre: false, apoderado: true } };

			expect(fichaAPayload(activo, null)).toMatchObject({ responsableRol: 'APODERADO', responsableRoles: ['APODERADO'] });
			expect(fichaAPayload({ ...activo, familiaresActivos: { padre: false, madre: false, apoderado: false } }, null)).toMatchObject({ responsableRol: null, responsableRoles: [] });
		});

		it('manda «vive con», la fecha de inscripción en ISO y el medio de pago', () => {
			const f = {
				...fichaVacia(hoy), viveConRoles: ['MADRE' as const], medioPago: 'YAPE' as const, fechaInscripcion: new Date(2027, 0, 8),
				familiaresActivos: { padre: false, madre: true, apoderado: false },
			};

			expect(fichaAPayload(f, null)).toMatchObject({ viveConRol: 'MADRE', viveConRoles: ['MADRE'], fechaInscripcion: '2027-01-08', medioPago: 'YAPE' });
			expect(fichaAPayload({ ...fichaVacia(hoy), fechaInscripcion: null }, null)).toMatchObject({ fechaInscripcion: null, medioPago: null, viveConRol: null, viveConRoles: [] });
		});

		it('un «vive con» sin su familiar activo no viaja', () => {
			expect(fichaAPayload({ ...fichaVacia(hoy), viveConRoles: ['PADRE', 'MADRE'] }, null)).toMatchObject({ viveConRol: null, viveConRoles: [] });
			const soloPadre = { ...fichaVacia(hoy), viveConRoles: ['PADRE' as const, 'MADRE' as const], familiaresActivos: { padre: true, madre: false, apoderado: false } };

			expect(fichaAPayload(soloPadre, null)).toMatchObject({ viveConRol: 'PADRE', viveConRoles: ['PADRE'] });
		});

		it('varios «vive con» y varios responsables viajan como arreglos y como los campos legados derivados', () => {
			const persona = { ...personaVacia(), nombres: 'X', apellidoPaterno: 'Y' };
			const f = {
				...fichaVacia(hoy), padre: persona, madre: persona, apoderado: persona,
				familiaresActivos: { padre: true, madre: true, apoderado: true },
				viveConRoles: ['MADRE' as const, 'PADRE' as const], responsableRoles: ['APODERADO' as const, 'MADRE' as const],
			};

			expect(fichaAPayload(f, null)).toMatchObject({
				viveConRoles: ['PADRE', 'MADRE'], viveConRol: 'AMBOS', responsableRoles: ['MADRE', 'APODERADO'], responsableRol: 'MADRE',
			});
			expect(fichaAPayload({ ...f, viveConRoles: ['PADRE', 'APODERADO'] }, null)).toMatchObject({ viveConRol: 'PADRE,APODERADO' });
			expect(fichaAPayload({ ...f, viveConRoles: ['PADRE', 'MADRE', 'APODERADO'] }, null).viveConRol).toBe('PADRE,MADRE,APODERADO');
		});

		it('la ficha nueva manda el colegio de procedencia vacío (null), Perú / peruano, hoy como fecha de inscripción y sede null', () => {
			expect(fichaAPayload(fichaVacia(hoy), null)).toMatchObject({
				colegioProcedencia: null, fechaInscripcion: '2026-12-02', paisNacimiento: 'Perú', nacionalidad: 'peruano', sedeId: null,
			});
		});

		it('guarda con solo el DNI del postulante: nombres vacíos viajan como null', () => {
			const payload = fichaAPayload({ ...fichaVacia(hoy), documentoNumero: ' 12345678 ' }, null);

			expect(payload).toMatchObject({ documentoTipo: 'DNI', documentoNumero: '12345678', nombres: null, apellidoPaterno: null });
		});

		it('domicilio compartido: quien vive con el alumno viaja con el domicilio del alumno (INV-PG34)', () => {
			const madre = { ...personaVacia(), nombres: 'Rosa', apellidoPaterno: 'Díaz', domicilio: 'Otra calle 5', distrito: 'Surco' };
			const padre = { ...personaVacia(), nombres: 'Mario', apellidoPaterno: 'Rojas', domicilio: 'Calle propia 9' };
			const f = {
				...fichaVacia(hoy), domicilio: 'Av. Lima 123', departamento: 'Lima', provincia: 'Lima', distrito: 'Miraflores', ubigeo: '150122',
				madre, padre, viveConRoles: ['MADRE' as const], familiaresActivos: { padre: true, madre: true, apoderado: false },
			};

			const payload = fichaAPayload(f, null);

			expect(payload.madre).toMatchObject({ domicilio: 'Av. Lima 123', departamento: 'Lima', provincia: 'Lima', distrito: 'Miraflores', ubigeo: '150122' });
			expect(payload.padre?.domicilio).toBe('Calle propia 9');
		});
	});

	describe('legado OTRO (xrepo-131)', () => {
		const legado = (parcial: Record<string, unknown> = {}) =>
			({
				id: 5, anio: 2027, situacion: 'EN_PROCESO', nombres: 'Lucía', apellidoPaterno: 'Rojas', tieneNecesidadEspecial: false, tieneHermanos: false,
				rowVersion: 'AAAC', responsableRol: 'OTRO', responsable: { id: 3, nombres: 'Tía', apellidoPaterno: 'Luna', documentoTipo: 'DNI', documentoNumero: '40111222', vive: true },
				padre: null, madre: null, ...parcial,
			}) as unknown as FichaDetalle;

		it('una ficha con responsable OTRO se muestra en el bloque apoderado, con el interruptor encendido y el parentesco vacío', () => {
			const form = fichaDesdeDetalle(legado());

			expect(form.apoderado).toMatchObject({ nombres: 'Tía', apellidoPaterno: 'Luna', documentoNumero: '40111222' });
			expect(form.apoderadoParentesco).toBe('');
			expect(form.familiaresActivos).toEqual({ padre: false, madre: false, apoderado: true });
			expect(form.responsableRoles).toEqual(['APODERADO']);
		});

		it('al guardar se manda como apoderado con responsableRoles [APODERADO] y sin bloque responsable', () => {
			const payload = fichaAPayload(fichaDesdeDetalle(legado()), 'AAAC');

			expect(payload).toMatchObject({ responsableRol: 'APODERADO', responsableRoles: ['APODERADO'] });
			expect(payload.apoderado).toMatchObject({ nombres: 'Tía', documentoNumero: '40111222' });
			expect(payload.responsable).toBeNull();
		});

		it('si la ficha ya trae apoderado, ese manda sobre el responsable legado', () => {
			const form = fichaDesdeDetalle(legado({ apoderado: { id: 8, nombres: 'Abuelo', apellidoPaterno: 'Paz', vive: true }, apoderadoParentesco: 'abuelo' }));

			expect(form.apoderado.nombres).toBe('Abuelo');
			expect(form.apoderadoParentesco).toBe('abuelo');
			expect(form.responsableRoles).toEqual(['APODERADO']);
		});

		it('OTRO sin persona deja el responsable sin elegir', () => {
			const form = fichaDesdeDetalle(legado({ responsable: null }));

			expect(form.responsableRoles).toEqual([]);
			expect(form.familiaresActivos.apoderado).toBe(false);
		});

		it('una ficha con apoderado, parentesco, vive con, fecha y medio de pago los lee y los vuelve a mandar igual', () => {
			const detalle = legado({
				responsableRol: 'APODERADO', responsable: null, apoderado: { id: 8, nombres: 'Ana', apellidoPaterno: 'Luna', vive: true },
				apoderadoParentesco: 'tía', viveConRol: 'APODERADO', fechaInscripcion: '2027-01-08T00:00:00', medioPago: 'PLIN', colegioProcedencia: 'San Juan',
			});

			const payload = fichaAPayload(fichaDesdeDetalle(detalle), 'AAAC');

			expect(payload).toMatchObject({
				responsableRol: 'APODERADO', responsableRoles: ['APODERADO'], apoderadoParentesco: 'tía', viveConRol: 'APODERADO', viveConRoles: ['APODERADO'],
				fechaInscripcion: '2027-01-08', medioPago: 'PLIN',
				colegioProcedencia: 'San Juan',
			});
			expect(payload.apoderado?.nombres).toBe('Ana');
		});

		it('una ficha cargada sin colegio de procedencia no recibe «Educa»: el valor por defecto es solo de la ficha nueva', () => {
			expect(fichaDesdeDetalle(legado({ colegioProcedencia: null })).colegioProcedencia).toBe('');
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

		it('el postulante manda UN teléfono (el del apoderado), «preguntar por» y domicilio completo; nunca el de emergencia', () => {
			const payload = fichaAPayload(
				{
					...fichaVacia(hoy), telefono: ' 999 ', preguntarPor: ' Tía Rosa ',
					departamento: 'Lima', provincia: 'Lima', distrito: 'Surco',
				},
				null,
			);

			expect(payload).toMatchObject({
				telefono: '999', preguntarPor: 'Tía Rosa', departamento: 'Lima', provincia: 'Lima', distrito: 'Surco',
			});
			expect(payload).not.toHaveProperty('telefonoEmergencia');
			expect(fichaAPayload(fichaVacia(hoy), null)).toMatchObject({ telefono: null, preguntarPor: null, distrito: null });
		});

		it('el tipo de verano viaja solo en una ficha de verano; sin elegir es null', () => {
			const verano = { ...fichaVacia(hoy), periodo: 'VERANO' as const, tipoVerano: 'REFORZAMIENTO' as const };

			expect(fichaAPayload(verano, null)).toMatchObject({ periodo: 'VERANO', tipoVerano: 'REFORZAMIENTO' });
			expect(fichaAPayload({ ...verano, tipoVerano: null }, null).tipoVerano).toBeNull();
			expect(fichaAPayload({ ...verano, periodo: 'REGULAR' }, null).tipoVerano).toBeNull();
		});

		it('la sede null viaja como null y una elegida como su id', () => {
			expect(fichaAPayload({ ...fichaVacia(hoy), sedeId: null }, null).sedeId).toBeNull();
			expect(fichaAPayload({ ...fichaVacia(hoy), sedeId: 7 }, null).sedeId).toBe(7);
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
