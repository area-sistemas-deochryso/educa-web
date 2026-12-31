import { describe, expect, it } from 'vitest';

import type { FichaDetalle } from '@data/models';
import {
	COLEGIO_PROCEDENCIA_POR_DEFECTO,
	GENTILICIO_POR_PAIS,
	OPCIONES_MEDIO_PAGO,
	OPCIONES_PERIODO_FICHA,
	OPCIONES_TIPO_VERANO,
	PAISES_FICHA,
	alternarRol,
	esPaisPorDefecto,
	fichaDesdeDetalle,
	fichaHermana,
	fichaVacia,
	gentilicioDePais,
	opcionesPais,
	ordenarRoles,
	paisYNacionalidadMostrados,
	rolesDeTextoViveCon,
	textoViveConDeRoles,
} from './ficha-form.model';

const hoy = new Date(2026, 11, 2, 15, 40);

describe('ficha-form.model', () => {
	it('el selector de periodo dice solo «Regular» y «Verano», sin meses', () => {
		expect(OPCIONES_PERIODO_FICHA).toEqual([
			{ valor: 'REGULAR', etiqueta: 'Regular' },
			{ valor: 'VERANO', etiqueta: 'Verano' },
		]);
	});

	it('una ficha nueva parte en periodo «Regular»', () => {
		expect(fichaVacia(hoy).periodo).toBe('REGULAR');
	});

	describe('fichaVacia (ficha nueva)', () => {
		it('el colegio de procedencia parte vacío (el servidor manda «Educa» solo para un alumno que ya estuvo)', () => {
			expect(fichaVacia(hoy).colegioProcedencia).toBe('');
			expect(COLEGIO_PROCEDENCIA_POR_DEFECTO).toBe('Educa');
		});

		it('el país parte en Perú y la nacionalidad en «peruano»; la sede y el tipo de verano, sin elegir', () => {
			expect(fichaVacia(hoy)).toMatchObject({ paisNacimiento: 'Perú', nacionalidad: 'peruano', sedeId: null, tipoVerano: null });
		});

		it('la fecha de inscripción es hoy, sin hora', () => {
			const f = fichaVacia(hoy).fechaInscripcion;

			expect([f?.getFullYear(), f?.getMonth(), f?.getDate(), f?.getHours()]).toEqual([2026, 11, 2, 0]);
		});

		it('sin familiares, sin «vive con», sin responsable ni medio de pago', () => {
			const f = fichaVacia(hoy);

			expect(f.familiaresActivos).toEqual({ padre: false, madre: false, apoderado: false });
			expect(f.viveConRoles).toEqual([]);
			expect(f.responsableRoles).toEqual([]);
			expect(f.medioPago).toBeNull();
			expect(f.apoderadoParentesco).toBe('');
		});

		it('el año es el siguiente y el periodo regular', () => {
			expect(fichaVacia(hoy)).toMatchObject({ anio: 2027, periodo: 'REGULAR' });
		});
	});

	describe('fichaDesdeDetalle (ficha cargada)', () => {
		const detalle = (parcial: Record<string, unknown> = {}) =>
			({
				id: 5, anio: 2027, situacion: 'EN_PROCESO', nombres: 'Lucía', apellidoPaterno: 'Rojas', tieneNecesidadEspecial: false, tieneHermanos: false,
				padre: null, madre: null, responsableRol: null, responsable: null, rowVersion: 'V1', ...parcial,
			}) as unknown as FichaDetalle;
		const persona = { id: 1, nombres: 'Mario', apellidoPaterno: 'Rojas', vive: true };

		it('no pisa el colegio de una ficha cargada con «Educa»: usa lo guardado, aunque esté vacío', () => {
			expect(fichaDesdeDetalle(detalle({ colegioProcedencia: null })).colegioProcedencia).toBe('');
			expect(fichaDesdeDetalle(detalle({ colegioProcedencia: 'San Juan' })).colegioProcedencia).toBe('San Juan');
		});

		it('una ficha con país vacío se muestra con Perú / peruano; un país guardado se conserva', () => {
			expect(fichaDesdeDetalle(detalle({ paisNacimiento: null, nacionalidad: null }))).toMatchObject({ paisNacimiento: 'Perú', nacionalidad: 'peruano' });
			expect(fichaDesdeDetalle(detalle({ paisNacimiento: 'Colombia', nacionalidad: 'venezolano' }))).toMatchObject({ paisNacimiento: 'Colombia', nacionalidad: 'venezolano' });
			expect(fichaDesdeDetalle(detalle({ paisNacimiento: 'Colombia', nacionalidad: null }))).toMatchObject({ paisNacimiento: 'Colombia', nacionalidad: 'colombiano' });
		});

		it('trae el tipo de verano y la sede de la ficha; sin ellos quedan en null', () => {
			expect(fichaDesdeDetalle(detalle({ periodo: 'VERANO', tipoVerano: 'ADELANTO', sedeId: 3 }))).toMatchObject({ periodo: 'VERANO', tipoVerano: 'ADELANTO', sedeId: 3 });
			expect(fichaDesdeDetalle(detalle())).toMatchObject({ tipoVerano: null, sedeId: null });
		});

		it('los interruptores «Cuenta con» parten según los familiares que traiga la ficha', () => {
			const f = fichaDesdeDetalle(detalle({ padre: persona, apoderado: { ...persona, id: 2 } }));

			expect(f.familiaresActivos).toEqual({ padre: true, madre: false, apoderado: true });
		});

		it('una ficha vieja sin los campos nuevos los deja vacíos', () => {
			const f = fichaDesdeDetalle(detalle());

			expect(f).toMatchObject({ viveConRoles: [], responsableRoles: [], fechaInscripcion: null, medioPago: null, apoderadoParentesco: '' });
		});

		it('lee con quién vive, fecha de inscripción y medio de pago', () => {
			const f = fichaDesdeDetalle(detalle({ padre: persona, viveConRol: 'PADRE', fechaInscripcion: '2027-01-08T00:00:00', medioPago: 'TARJETA' }));

			expect(f.viveConRoles).toEqual(['PADRE']);
			expect(f.medioPago).toBe('TARJETA');
			expect([f.fechaInscripcion?.getFullYear(), f.fechaInscripcion?.getMonth(), f.fechaInscripcion?.getDate()]).toEqual([2027, 0, 8]);
		});
	});

	describe('país y nacionalidad', () => {
		it('la lista va Perú, Colombia, Venezuela y luego alfabética', () => {
			expect(PAISES_FICHA).toEqual(['Perú', 'Colombia', 'Venezuela', 'Argentina', 'Bolivia', 'Brasil', 'Chile', 'Ecuador', 'España', 'Estados Unidos', 'México']);
			expect(PAISES_FICHA.slice(3)).toEqual([...PAISES_FICHA.slice(3)].sort((a, b) => a.localeCompare(b, 'es')));
		});

		it('cada país de la lista tiene su gentilicio', () => {
			expect(PAISES_FICHA.map((p) => gentilicioDePais(p))).toEqual([
				'peruano', 'colombiano', 'venezolano', 'argentino', 'boliviano', 'brasileño', 'chileno', 'ecuatoriano', 'español', 'estadounidense', 'mexicano',
			]);
			expect(Object.keys(GENTILICIO_POR_PAIS)).toHaveLength(PAISES_FICHA.length);
		});

		it('un país fuera de la lista no tiene gentilicio (la nacionalidad no se toca)', () => {
			expect(gentilicioDePais('Francia')).toBeNull();
			expect(gentilicioDePais('')).toBeNull();
		});

		it('un país guardado que no está en la lista se conserva como opción extra, al final', () => {
			expect(opcionesPais('Perú').map((o) => o.valor)).toEqual([...PAISES_FICHA]);
			expect(opcionesPais('').map((o) => o.valor)).toEqual([...PAISES_FICHA]);
			expect(opcionesPais('Francia').map((o) => o.valor)).toEqual([...PAISES_FICHA, 'Francia']);
		});

		it('un país vacío se muestra como Perú; una nacionalidad vacía, con el gentilicio del país', () => {
			expect(paisYNacionalidadMostrados('', '')).toEqual({ paisNacimiento: 'Perú', nacionalidad: 'peruano' });
			expect(paisYNacionalidadMostrados(null, 'argentino')).toEqual({ paisNacimiento: 'Perú', nacionalidad: 'argentino' });
			expect(paisYNacionalidadMostrados('Chile', null)).toEqual({ paisNacimiento: 'Chile', nacionalidad: 'chileno' });
			expect(paisYNacionalidadMostrados('Francia', null)).toEqual({ paisNacimiento: 'Francia', nacionalidad: '' });
		});

		it('Perú con «peruano» es el valor por defecto; cualquier otro no', () => {
			expect(esPaisPorDefecto('Perú', 'peruano')).toBe(true);
			expect(esPaisPorDefecto('Perú', 'colombiano')).toBe(false);
			expect(esPaisPorDefecto('Colombia', 'colombiano')).toBe(false);
		});
	});

	describe('tipo de verano', () => {
		it('ofrece nivelación, reforzamiento y adelanto', () => {
			expect(OPCIONES_TIPO_VERANO).toEqual([
				{ valor: 'NIVELACION', etiqueta: 'Nivelación' },
				{ valor: 'REFORZAMIENTO', etiqueta: 'Reforzamiento' },
				{ valor: 'ADELANTO', etiqueta: 'Adelanto' },
			]);
		});
	});

	describe('fichaHermana (la otra pestaña, aún sin crear)', () => {
		const origen = {
			...fichaVacia(hoy),
			nombres: 'Lucía', apellidoPaterno: 'Rojas', documentoNumero: '71234567', telefono: '999', domicilio: 'Av. Lima 1',
			paisNacimiento: 'Colombia', nacionalidad: 'colombiano', colegioProcedencia: 'Educa', tieneNecesidadEspecial: true, necesidadEspecialDetalle: 'TDAH',
			familiaresActivos: { padre: true, madre: false, apoderado: false }, viveConRoles: ['PADRE' as const],
			sedeId: 4, medioPago: 'YAPE' as const, tipoVerano: 'NIVELACION' as const, fechaInscripcion: new Date(2026, 0, 5),
		};

		it('conserva lo compartido y deja en blanco lo propio del periodo', () => {
			const h = fichaHermana(origen, 'VERANO', hoy);

			expect(h).toMatchObject({
				periodo: 'VERANO', nombres: 'Lucía', documentoNumero: '71234567', telefono: '999', domicilio: 'Av. Lima 1', paisNacimiento: 'Colombia',
				nacionalidad: 'colombiano', colegioProcedencia: 'Educa', tieneNecesidadEspecial: true, necesidadEspecialDetalle: 'TDAH', viveConRoles: ['PADRE'],
				sedeId: null, medioPago: null, tipoVerano: null,
			});
			expect(h.familiaresActivos).toEqual({ padre: true, madre: false, apoderado: false });
		});

		it('la fecha de inscripción es hoy, sin hora', () => {
			const f = fichaHermana(origen, 'REGULAR', hoy).fechaInscripcion;

			expect([f?.getFullYear(), f?.getMonth(), f?.getDate(), f?.getHours()]).toEqual([2026, 11, 2, 0]);
		});
	});

	describe('«Vive con» y responsable económico como conjuntos', () => {
		const detalle = (parcial: Record<string, unknown> = {}) =>
			({
				id: 5, anio: 2027, situacion: 'EN_PROCESO', nombres: 'Lucía', apellidoPaterno: 'Rojas', tieneNecesidadEspecial: false, tieneHermanos: false,
				padre: null, madre: null, responsableRol: null, responsable: null, rowVersion: 'V1', ...parcial,
			}) as unknown as FichaDetalle;

		it('si el servidor trae los arreglos, mandan sobre los campos legados', () => {
			const f = fichaDesdeDetalle(detalle({ viveConRol: 'PADRE', viveConRoles: ['APODERADO', 'MADRE'], responsableRol: 'PADRE', responsableRoles: ['MADRE', 'PADRE'] }));

			expect(f.viveConRoles).toEqual(['MADRE', 'APODERADO']);
			expect(f.responsableRoles).toEqual(['PADRE', 'MADRE']);
		});

		it('con un servidor anterior se derivan de los legados: AMBOS es padre y madre', () => {
			expect(fichaDesdeDetalle(detalle({ viveConRol: 'AMBOS' })).viveConRoles).toEqual(['PADRE', 'MADRE']);
			expect(fichaDesdeDetalle(detalle({ viveConRol: 'MADRE,APODERADO' })).viveConRoles).toEqual(['MADRE', 'APODERADO']);
			expect(fichaDesdeDetalle(detalle({ responsableRol: 'MADRE' })).responsableRoles).toEqual(['MADRE']);
		});

		it('el responsable legado OTRO pasa a apoderado solo si la persona se pudo mostrar como apoderado', () => {
			const otro = { id: 3, nombres: 'Tía', apellidoPaterno: 'Luna', vive: true };

			expect(fichaDesdeDetalle(detalle({ responsableRol: 'OTRO', responsable: otro })).responsableRoles).toEqual(['APODERADO']);
			expect(fichaDesdeDetalle(detalle({ responsableRol: 'OTRO', responsable: null })).responsableRoles).toEqual([]);
			expect(fichaDesdeDetalle(detalle({ responsableRol: 'OTRO', responsableRoles: [], responsable: otro })).responsableRoles).toEqual(['APODERADO']);
		});

		it('ordenar quita repetidos e inválidos y deja padre, madre, apoderado', () => {
			expect(ordenarRoles(['APODERADO', 'PADRE', 'PADRE', 'OTRO', 'MADRE'])).toEqual(['PADRE', 'MADRE', 'APODERADO']);
			expect(ordenarRoles(null)).toEqual([]);
		});

		it('alternar marca y desmarca un rol manteniendo el orden', () => {
			expect(alternarRol(['MADRE'], 'PADRE')).toEqual(['PADRE', 'MADRE']);
			expect(alternarRol(['PADRE', 'MADRE'], 'PADRE')).toEqual(['MADRE']);
		});

		it('el texto canónico: un rol, AMBOS para padre y madre, y coma sin espacios para el resto', () => {
			expect(textoViveConDeRoles([])).toBeNull();
			expect(textoViveConDeRoles(['MADRE'])).toBe('MADRE');
			expect(textoViveConDeRoles(['MADRE', 'PADRE'])).toBe('AMBOS');
			expect(textoViveConDeRoles(['APODERADO', 'PADRE'])).toBe('PADRE,APODERADO');
			expect(textoViveConDeRoles(['APODERADO', 'MADRE'])).toBe('MADRE,APODERADO');
			expect(textoViveConDeRoles(['APODERADO', 'MADRE', 'PADRE'])).toBe('PADRE,MADRE,APODERADO');
		});

		it('el texto legado se lee de vuelta sin cambiar (ida y vuelta de los 7 valores)', () => {
			for (const texto of ['PADRE', 'MADRE', 'APODERADO', 'AMBOS', 'PADRE,APODERADO', 'MADRE,APODERADO', 'PADRE,MADRE,APODERADO']) {
				expect(textoViveConDeRoles(rolesDeTextoViveCon(texto))).toBe(texto);
			}
			expect(rolesDeTextoViveCon(null)).toEqual([]);
			expect(rolesDeTextoViveCon('')).toEqual([]);
		});
	});

	it('ofrece los siete medios de pago del contrato', () => {
		expect(OPCIONES_MEDIO_PAGO.map((o) => o.valor)).toEqual(['EFECTIVO', 'TARJETA', 'YAPE', 'PLIN', 'TRANSFERENCIA', 'DEPOSITO', 'OTRO']);
	});
});
