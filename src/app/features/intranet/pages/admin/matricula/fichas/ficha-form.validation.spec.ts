import { describe, expect, it } from 'vitest';

import { fichaVacia, personaVacia } from './ficha-form.model';
import type { BloquePersona, FichaForm, PersonaForm } from './ficha-form.model';
import { errorDeDocumento, faltaParaPromover, validarFicha } from './ficha-form.validation';

const hoy = new Date(2026, 11, 2);
const minima = (): FichaForm => ({ ...fichaVacia(hoy), nombres: 'Lucía', apellidoPaterno: 'Rojas' });
/** Enciende los familiares dados («Cuenta con»): sin eso una persona no se valida ni viaja. */
const con = (f: FichaForm, ...bloques: BloquePersona[]): FichaForm => ({
	...f,
	familiaresActivos: { ...f.familiaresActivos, ...Object.fromEntries(bloques.map((b) => [b, true])) },
});
const persona = (parcial: Partial<PersonaForm> = {}): PersonaForm => ({ ...personaVacia(), nombres: 'Mario', apellidoPaterno: 'Rojas', ...parcial });

describe('ficha-form.validation', () => {
	describe('guardado parcial (INV-PG22)', () => {
		it('con solo año, nombres y apellido paterno del postulante no hay errores', () => {
			expect(validarFicha(minima())).toEqual({});
		});

		it('una ficha vacía pide los nombres y el apellido paterno del postulante', () => {
			const errores = validarFicha(fichaVacia(hoy));

			expect(Object.keys(errores)).toEqual(['postulante.nombres', 'postulante.apellidoPaterno']);
		});

		it('el año debe estar entre 2020 y 2100', () => {
			expect(validarFicha({ ...minima(), anio: 2019 })['postulante.anio']).toContain('2020');
			expect(validarFicha({ ...minima(), anio: 2101 })['postulante.anio']).toBeDefined();
			expect(validarFicha({ ...minima(), anio: null })['postulante.anio']).toBeDefined();
			expect(validarFicha({ ...minima(), anio: 2027 })['postulante.anio']).toBeUndefined();
		});

		it('un bloque de persona sin datos no exige nada', () => {
			expect(validarFicha({ ...minima(), padre: { ...personaVacia(), vive: false } })).toEqual({});
		});

		it('un bloque activo con algún dato exige nombres y apellido paterno', () => {
			const errores = validarFicha(con({ ...minima(), madre: { ...personaVacia(), telefono: '999' } }, 'madre'));

			expect(errores['madre.nombres']).toBeDefined();
			expect(errores['madre.apellidoPaterno']).toBeDefined();
		});
	});

	describe('documento por tipo (INV-D01 solo aplica al DNI)', () => {
		it('DNI: solo dígitos, hasta 8', () => {
			expect(errorDeDocumento('DNI', '12345678')).toBeNull();
			expect(errorDeDocumento('DNI', '123456789')).not.toBeNull();
			expect(errorDeDocumento('DNI', '1234567A')).not.toBeNull();
		});

		it('CE y otro: letras y dígitos sin guiones, hasta 20, sin exigir 8', () => {
			expect(errorDeDocumento('CE', '001234')).toBeNull();
			expect(errorDeDocumento('CE', 'AB-123')).not.toBeNull();
			expect(errorDeDocumento('OTRO', 'A'.repeat(21))).not.toBeNull();
			expect(errorDeDocumento('OTRO', 'A'.repeat(20))).toBeNull();
		});

		it('un documento vacío no es error', () => {
			expect(errorDeDocumento('DNI', '  ')).toBeNull();
		});

		it('se aplica al postulante y a cada persona', () => {
			const errores = validarFicha(con({
				...minima(),
				documentoNumero: 'ABC',
				padre: persona({ documentoNumero: '1234567890' }),
			}, 'padre'));

			expect(errores['postulante.documento']).toBeDefined();
			expect(errores['padre.documento']).toBeDefined();
		});

		it('padre y madre con el mismo documento no se admiten', () => {
			const errores = validarFicha(con({
				...minima(),
				padre: persona({ documentoNumero: '12345678' }),
				madre: persona({ nombres: 'Rosa', documentoNumero: ' 12345678 ' }),
			}, 'padre', 'madre'));

			expect(errores['madre.documento']).toContain('mismo documento');
		});
	});

	describe('responsable económico', () => {
		it('elegir al padre exige que el padre tenga datos', () => {
			expect(validarFicha(con({ ...minima(), responsableRoles: ['PADRE'] }, 'padre'))['responsable.rol']).toContain('padre');
			expect(validarFicha(con({ ...minima(), responsableRoles: ['PADRE'], padre: persona() }, 'padre'))['responsable.rol']).toBeUndefined();
		});

		it('elegir a la madre exige que la madre tenga datos', () => {
			expect(validarFicha(con({ ...minima(), responsableRoles: ['MADRE'] }, 'madre'))['responsable.rol']).toContain('madre');
		});

		it('elegir al apoderado exige que esté activo y tenga datos', () => {
			expect(validarFicha({ ...minima(), responsableRoles: ['APODERADO'] })['responsable.rol']).toContain('no está activo');
			expect(validarFicha(con({ ...minima(), responsableRoles: ['APODERADO'] }, 'apoderado'))['responsable.rol']).toContain('no registraste');
			expect(
				validarFicha(con({ ...minima(), responsableRoles: ['APODERADO'], apoderado: persona() }, 'apoderado'))['responsable.rol'],
			).toBeUndefined();
		});

		it('un responsable que apunta a un familiar desactivado se rechaza', () => {
			const f = { ...minima(), responsableRoles: ['MADRE' as const], madre: persona() };

			expect(validarFicha(f)['responsable.rol']).toContain('no está activo');
		});

		it('con varios responsables cada uno exige su persona con datos', () => {
			const dos = con({ ...minima(), responsableRoles: ['PADRE', 'MADRE'], padre: persona() }, 'padre', 'madre');

			expect(validarFicha(dos)['responsable.rol']).toContain('madre');
			expect(validarFicha({ ...dos, madre: persona() })['responsable.rol']).toBeUndefined();
		});

		it('el correo del responsable, si se escribe, debe ser válido', () => {
			expect(validarFicha({ ...minima(), responsableCorreo: 'abc' })['responsable.correo']).toBeDefined();
			expect(validarFicha({ ...minima(), responsableCorreo: 'a@b.pe' })['responsable.correo']).toBeUndefined();
		});
	});

	describe('campos nuevos de la ficha en papel (F14)', () => {
		it('el e-mail laboral debe tener formato de correo', () => {
			expect(validarFicha(con({ ...minima(), padre: persona({ laboralCorreo: 'sin-arroba' }) }, 'padre'))['padre.laboralCorreo']).toBeDefined();
			expect(validarFicha(con({ ...minima(), padre: persona({ laboralCorreo: 'p@trabajo.pe' }) }, 'padre'))['padre.laboralCorreo']).toBeUndefined();
			expect(validarFicha(con({ ...minima(), madre: persona() }, 'madre'))['madre.laboralCorreo']).toBeUndefined();
		});

		it('departamento, provincia y distrito de una persona admiten hasta 60 caracteres', () => {
			const largo = 'x'.repeat(61);
			const errores = validarFicha(con({ ...minima(), padre: persona({ departamento: largo, distrito: 'x'.repeat(60) }) }, 'padre'));

			expect(errores['padre.departamento']).toBeDefined();
			expect(errores['padre.distrito']).toBeUndefined();
		});

		it('el postulante: teléfonos hasta 20, «preguntar por» hasta 100 y ubicación hasta 60', () => {
			const errores = validarFicha({
				...minima(), telefono: '9'.repeat(21), preguntarPor: 'x'.repeat(101), provincia: 'x'.repeat(61),
			});

			expect(errores['postulante.telefono']).toBeDefined();
			expect(errores['postulante.preguntarPor']).toBeDefined();
			expect(errores['postulante.provincia']).toBeDefined();
		});

		it('con los campos nuevos vacíos no hay errores', () => {
			expect(validarFicha(minima())).toEqual({});
		});
	});

	describe('ubigeo y correo de persona', () => {
		it('el ubigeo son 6 dígitos', () => {
			expect(validarFicha({ ...minima(), ubigeo: '1501' })['postulante.ubigeo']).toBeDefined();
			expect(validarFicha({ ...minima(), ubigeo: '150101' })['postulante.ubigeo']).toBeUndefined();
		});

		it('el correo de una persona, si se escribe, debe ser válido', () => {
			expect(validarFicha(con({ ...minima(), padre: persona({ correo: 'x' }) }, 'padre'))['padre.correo']).toBeDefined();
		});
	});

	describe('guardar con solo el DNI (INV-PG22 enmendada)', () => {
		const soloDni = (): FichaForm => ({ ...fichaVacia(hoy), documentoNumero: '12345678' });

		it('año + DNI del postulante alcanza, sin nombres', () => {
			expect(validarFicha(soloDni())).toEqual({});
		});

		it('sin DNI ni nombres se rechaza y el mensaje ofrece las dos salidas', () => {
			const errores = validarFicha(fichaVacia(hoy));

			expect(errores['postulante.nombres']).toContain('DNI');
			expect(errores['postulante.apellidoPaterno']).toContain('DNI');
		});

		it('sin DNI, nombres sin apellido paterno pide solo el apellido', () => {
			const errores = validarFicha({ ...fichaVacia(hoy), nombres: 'Lucía' });

			expect(Object.keys(errores)).toEqual(['postulante.apellidoPaterno']);
			expect(errores['postulante.apellidoPaterno']).toBe('Escribe el apellido paterno del postulante.');
		});

		it('un carné de extranjería no cuenta como DNI: sin nombres se rechaza', () => {
			const errores = validarFicha({ ...fichaVacia(hoy), documentoTipo: 'CE', documentoNumero: '001234' });

			expect(errores['postulante.nombres']).toBeDefined();
		});

		it('un DNI mal escrito sigue marcando su formato', () => {
			expect(validarFicha({ ...fichaVacia(hoy), documentoNumero: '1234567890' })['postulante.documento']).toBeDefined();
		});

		it('una persona activa con algún dato sigue exigiendo nombres y apellido paterno aunque el postulante tenga DNI', () => {
			const errores = validarFicha(con({ ...soloDni(), padre: { ...personaVacia(), telefono: '999' } }, 'padre'));

			expect(errores['padre.nombres']).toBeDefined();
			expect(errores['padre.apellidoPaterno']).toBeDefined();
		});

		it('un familiar desactivado no se valida aunque quede con datos a medias', () => {
			expect(validarFicha({ ...soloDni(), padre: { ...personaVacia(), telefono: '999' } })).toEqual({});
		});
	});

	describe('familia (xrepo-131)', () => {
		it('«Vive con» exige que ese familiar esté activo', () => {
			expect(validarFicha({ ...minima(), viveConRoles: ['PADRE'] })['familia.viveCon']).toContain('no está activo');
			expect(validarFicha(con({ ...minima(), viveConRoles: ['PADRE'] }, 'padre'))['familia.viveCon']).toBeUndefined();
		});

		it('con varios marcados, cada uno exige a su familiar activo', () => {
			expect(validarFicha(con({ ...minima(), viveConRoles: ['PADRE', 'MADRE'] }, 'padre'))['familia.viveCon']).toContain('la madre');
			expect(validarFicha(con({ ...minima(), viveConRoles: ['PADRE', 'MADRE'] }, 'padre', 'madre'))['familia.viveCon']).toBeUndefined();
		});

		it('«Vive con» apoderado exige al apoderado activo', () => {
			expect(validarFicha({ ...minima(), viveConRoles: ['APODERADO'] })['familia.viveCon']).toBeDefined();
			expect(validarFicha(con({ ...minima(), viveConRoles: ['APODERADO'] }, 'apoderado'))['familia.viveCon']).toBeUndefined();
		});

		it('el apoderado con solo el parentesco escrito exige sus nombres y apellido paterno', () => {
			const errores = validarFicha(con({ ...minima(), apoderadoParentesco: 'tía' }, 'apoderado'));

			expect(errores['apoderado.nombres']).toBeDefined();
			expect(errores['apoderado.apellidoPaterno']).toBeDefined();
		});

		it('el parentesco admite hasta 40 caracteres', () => {
			const f = con({ ...minima(), apoderado: persona(), apoderadoParentesco: 'x'.repeat(41) }, 'apoderado');

			expect(validarFicha(f)['apoderado.parentesco']).toBeDefined();
			expect(validarFicha({ ...f, apoderadoParentesco: 'x'.repeat(40) })['apoderado.parentesco']).toBeUndefined();
		});

		it('el apoderado no puede repetir el documento del padre ni de la madre', () => {
			const base = con({ ...minima(), padre: persona({ documentoNumero: '11111111' }), madre: persona({ nombres: 'Rosa', documentoNumero: '22222222' }) }, 'padre', 'madre', 'apoderado');

			expect(validarFicha({ ...base, apoderado: persona({ nombres: 'Tía', documentoNumero: '11111111' }) })['apoderado.documento']).toContain('padre');
			expect(validarFicha({ ...base, apoderado: persona({ nombres: 'Tía', documentoNumero: '22222222' }) })['apoderado.documento']).toContain('madre');
			expect(validarFicha({ ...base, apoderado: persona({ nombres: 'Tía', documentoNumero: '33333333' }) })['apoderado.documento']).toBeUndefined();
		});

		it('la fecha de inscripción debe estar entre 2020 y 2100', () => {
			expect(validarFicha({ ...minima(), fechaInscripcion: new Date(2019, 0, 1) })['inscripcion.fecha']).toBeDefined();
			expect(validarFicha({ ...minima(), fechaInscripcion: new Date(2027, 0, 8) })['inscripcion.fecha']).toBeUndefined();
			expect(validarFicha({ ...minima(), fechaInscripcion: null })['inscripcion.fecha']).toBeUndefined();
		});
	});

	describe('faltaParaPromover (contrato de F4, INV-PG22)', () => {
		const exigidos = (f: FichaForm) => faltaParaPromover(f).filter((x) => x.nivel === 'exigido').map((x) => x.clave);
		const recomendados = (f: FichaForm) => faltaParaPromover(f).filter((x) => x.nivel === 'recomendado').map((x) => x.clave);

		it('una ficha mínima exige el DNI y recomienda grado y responsable con su correo', () => {
			expect(exigidos(minima())).toEqual(['documento']);
			expect(recomendados(minima())).toEqual(['grado', 'responsable', 'correo']);
		});

		it('con DNI y nombres ya se puede promover: grado y responsable no bloquean', () => {
			expect(exigidos({ ...minima(), documentoNumero: '12345678' })).toEqual([]);
		});

		it('un carné de extranjería u otro documento no promueve, aunque esté escrito', () => {
			const ce = faltaParaPromover({ ...minima(), documentoTipo: 'CE', documentoNumero: '001234567' });

			expect(ce.find((x) => x.clave === 'documento')?.nivel).toBe('exigido');
			expect(ce.find((x) => x.clave === 'documento')?.etiqueta).toContain('no se puede promover');
		});

		it('una ficha de VERANO exige el tipo de verano para promover; con tipo, o en Regular, no', () => {
			const verano = { ...minima(), documentoNumero: '12345678', periodo: 'VERANO' as const };

			expect(exigidos(verano)).toEqual(['tipoVerano']);
			expect(exigidos({ ...verano, tipoVerano: 'REFORZAMIENTO' })).toEqual([]);
			expect(exigidos({ ...verano, periodo: 'REGULAR' })).toEqual([]);
		});

		it('la sede no se exige ni para guardar ni para promover', () => {
			expect(validarFicha({ ...minima(), sedeId: null })).toEqual({});
			expect(faltaParaPromover({ ...minima(), documentoNumero: '12345678', sedeId: null }).some((f) => f.clave === 'sede')).toBe(false);
		});

		it('sin nombres o sin apellido paterno exige ambos juntos', () => {
			expect(exigidos({ ...fichaVacia(hoy), documentoNumero: '12345678' })).toEqual(['nombre']);
		});

		it('una ficha completa no falta nada', () => {
			const completa: FichaForm = {
				...minima(),
				documentoNumero: '12345678',
				gradoId: 2,
				responsableRoles: ['PADRE'],
				padre: persona(),
				responsableCorreo: 'a@b.pe',
			};

			expect(faltaParaPromover(completa)).toEqual([]);
		});

		it('cada faltante dice en qué sección se completa', () => {
			const porClave = Object.fromEntries(faltaParaPromover(minima()).map((f) => [f.clave, f.seccion]));

			expect(porClave).toEqual({ documento: 'postulante', grado: 'postulante', responsable: 'responsable', correo: 'responsable' });
		});
	});
});
