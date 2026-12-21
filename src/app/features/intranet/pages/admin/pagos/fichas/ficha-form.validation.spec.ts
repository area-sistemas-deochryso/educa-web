import { describe, expect, it } from 'vitest';

import { fichaVacia, personaVacia } from './ficha-form.model';
import type { FichaForm, PersonaForm } from './ficha-form.model';
import { errorDeDocumento, faltaParaPromover, validarFicha } from './ficha-form.validation';

const hoy = new Date(2026, 11, 2);
const minima = (): FichaForm => ({ ...fichaVacia(hoy), nombres: 'Lucía', apellidoPaterno: 'Rojas' });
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

		it('un bloque con algún dato exige nombres y apellido paterno', () => {
			const errores = validarFicha({ ...minima(), madre: { ...personaVacia(), telefono: '999' } });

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
			const errores = validarFicha({
				...minima(),
				documentoNumero: 'ABC',
				padre: persona({ documentoNumero: '1234567890' }),
			});

			expect(errores['postulante.documento']).toBeDefined();
			expect(errores['padre.documento']).toBeDefined();
		});

		it('padre y madre con el mismo documento no se admiten', () => {
			const errores = validarFicha({
				...minima(),
				padre: persona({ documentoNumero: '12345678' }),
				madre: persona({ nombres: 'Rosa', documentoNumero: ' 12345678 ' }),
			});

			expect(errores['madre.documento']).toContain('mismo documento');
		});
	});

	describe('responsable económico', () => {
		it('elegir al padre exige que el padre tenga datos', () => {
			expect(validarFicha({ ...minima(), responsableRol: 'PADRE' })['responsable.rol']).toContain('padre');
			expect(validarFicha({ ...minima(), responsableRol: 'PADRE', padre: persona() })['responsable.rol']).toBeUndefined();
		});

		it('elegir a la madre exige que la madre tenga datos', () => {
			expect(validarFicha({ ...minima(), responsableRol: 'MADRE' })['responsable.rol']).toContain('madre');
		});

		it('«otra persona» exige sus datos, con nombres y apellido paterno', () => {
			expect(validarFicha({ ...minima(), responsableRol: 'OTRO' })['responsable.rol']).toBeDefined();
			const errores = validarFicha({ ...minima(), responsableRol: 'OTRO', responsable: { ...personaVacia(), telefono: '1' } });
			expect(errores['responsable.nombres']).toBeDefined();
		});

		it('el correo del responsable, si se escribe, debe ser válido', () => {
			expect(validarFicha({ ...minima(), responsableCorreo: 'abc' })['responsable.correo']).toBeDefined();
			expect(validarFicha({ ...minima(), responsableCorreo: 'a@b.pe' })['responsable.correo']).toBeUndefined();
		});
	});

	describe('campos nuevos de la ficha en papel (F14)', () => {
		it('el e-mail laboral debe tener formato de correo', () => {
			expect(validarFicha({ ...minima(), padre: persona({ laboralCorreo: 'sin-arroba' }) })['padre.laboralCorreo']).toBeDefined();
			expect(validarFicha({ ...minima(), padre: persona({ laboralCorreo: 'p@trabajo.pe' }) })['padre.laboralCorreo']).toBeUndefined();
			expect(validarFicha({ ...minima(), madre: persona() })['madre.laboralCorreo']).toBeUndefined();
		});

		it('departamento, provincia y distrito de una persona admiten hasta 60 caracteres', () => {
			const largo = 'x'.repeat(61);
			const errores = validarFicha({ ...minima(), padre: persona({ departamento: largo, distrito: 'x'.repeat(60) }) });

			expect(errores['padre.departamento']).toBeDefined();
			expect(errores['padre.distrito']).toBeUndefined();
		});

		it('el postulante: teléfonos hasta 20, «preguntar por» hasta 100 y ubicación hasta 60', () => {
			const errores = validarFicha({
				...minima(), telefono: '9'.repeat(21), telefonoEmergencia: '9'.repeat(20), preguntarPor: 'x'.repeat(101), provincia: 'x'.repeat(61),
			});

			expect(errores['postulante.telefono']).toBeDefined();
			expect(errores['postulante.telefonoEmergencia']).toBeUndefined();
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
			expect(validarFicha({ ...minima(), padre: persona({ correo: 'x' }) })['padre.correo']).toBeDefined();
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

		it('sin nombres o sin apellido paterno exige ambos juntos', () => {
			expect(exigidos({ ...fichaVacia(hoy), documentoNumero: '12345678' })).toEqual(['nombre']);
		});

		it('una ficha completa no falta nada', () => {
			const completa: FichaForm = {
				...minima(),
				documentoNumero: '12345678',
				gradoId: 2,
				responsableRol: 'PADRE',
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
