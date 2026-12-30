import { describe, expect, it } from 'vitest';

import {
	ajustarFamilia,
	bloquesActivos,
	bloquesConDomicilioDelAlumno,
	fijarFamiliar,
	fijarResponsable,
	fijarViveCon,
	opcionesResponsable,
	opcionesViveCon,
	sincronizarDomicilio,
} from './ficha-form.familia';
import { type BloquePersona, type FichaForm, fichaVacia, personaVacia } from './ficha-form.model';

const hoy = new Date(2026, 11, 2);
const con = (...bloques: BloquePersona[]): FichaForm =>
	bloques.reduce((f, b) => fijarFamiliar(f, b, true), fichaVacia(hoy));

describe('ficha-form.familia', () => {
	describe('opciones válidas', () => {
		it('sin familiares no hay nada que elegir', () => {
			const f = fichaVacia(hoy);

			expect(opcionesViveCon(f)).toEqual([]);
			expect(opcionesResponsable(f)).toEqual([]);
		});

		it('«Vive con» ofrece solo las opciones cuyos familiares están activos; «Ambos» exige padre y madre', () => {
			expect(opcionesViveCon(con('padre'))).toEqual(['PADRE']);
			expect(opcionesViveCon(con('padre', 'madre'))).toEqual(['PADRE', 'MADRE', 'AMBOS']);
			expect(opcionesViveCon(con('madre', 'apoderado'))).toEqual(['MADRE', 'APODERADO']);
			expect(opcionesViveCon(con('padre', 'madre', 'apoderado'))).toEqual(['PADRE', 'MADRE', 'AMBOS', 'APODERADO']);
		});

		it('el responsable se elige solo entre los activos', () => {
			expect(opcionesResponsable(con('madre', 'apoderado'))).toEqual(['MADRE', 'APODERADO']);
		});

		it('los bloques activos salen en el orden del papel', () => {
			expect(bloquesActivos(con('apoderado', 'padre'))).toEqual(['padre', 'apoderado']);
		});
	});

	describe('elegir', () => {
		it('un «Vive con» sin su familiar activo se ignora', () => {
			const f = fichaVacia(hoy);

			expect(fijarViveCon(f, 'PADRE')).toBe(f);
			expect(fijarViveCon(con('padre'), 'AMBOS').viveConRol).toBeNull();
			expect(fijarViveCon(con('padre'), 'PADRE').viveConRol).toBe('PADRE');
		});

		it('un responsable fuera de los activos se ignora', () => {
			expect(fijarResponsable(fichaVacia(hoy), 'PADRE').responsableRol).toBeNull();
			expect(fijarResponsable(con('padre'), 'PADRE').responsableRol).toBe('PADRE');
		});

		it('apagar a un familiar quita el «Vive con» y el responsable que apuntaban a él, y conserva lo escrito', () => {
			let f = con('padre', 'madre');
			f = { ...f, padre: { ...personaVacia(), nombres: 'Mario' } };
			f = fijarResponsable(fijarViveCon(f, 'AMBOS'), 'PADRE');

			const apagado = fijarFamiliar(f, 'padre', false);

			expect(apagado.viveConRol).toBeNull();
			expect(apagado.responsableRol).toBeNull();
			expect(apagado.padre.nombres).toBe('Mario');
		});

		it('apagar a otro familiar no toca un «Vive con» que sigue siendo válido', () => {
			const f = fijarFamiliar(fijarViveCon(con('padre', 'apoderado'), 'PADRE'), 'apoderado', false);

			expect(f.viveConRol).toBe('PADRE');
		});

		it('ajustarFamilia deja un responsable legado OTRO sin elegir', () => {
			expect(ajustarFamilia({ ...con('padre'), responsableRol: 'OTRO' }).responsableRol).toBeNull();
		});
	});

	describe('domicilio compartido (INV-PG34)', () => {
		const alumno = (f: FichaForm): FichaForm => ({
			...f, domicilio: 'Av. Lima 123', departamento: 'Lima', provincia: 'Lima', distrito: 'Miraflores', ubigeo: '150122',
		});

		it('al elegir «Vive con» copia el domicilio del alumno a esa persona y deja el de la otra', () => {
			let f = alumno(con('padre', 'madre'));
			f = { ...f, padre: { ...f.padre, domicilio: 'Calle propia 9' }, madre: { ...f.madre, domicilio: 'Otra 5' } };

			const r = fijarViveCon(f, 'MADRE');

			expect(r.madre).toMatchObject({ domicilio: 'Av. Lima 123', departamento: 'Lima', provincia: 'Lima', distrito: 'Miraflores', ubigeo: '150122' });
			expect(r.padre.domicilio).toBe('Calle propia 9');
			expect(bloquesConDomicilioDelAlumno(r)).toEqual(['madre']);
		});

		it('una persona totalmente vacía no hereda el domicilio (así guardar no le exige nombres)', () => {
			const r = fijarViveCon(alumno(con('padre')), 'PADRE');

			expect(r.padre.domicilio).toBe('');
			expect(r.padre.distrito).toBe('');
		});

		it('apenas la persona tiene algún dato, hereda el domicilio del alumno', () => {
			const f = fijarViveCon(alumno(con('padre')), 'PADRE');
			const r = sincronizarDomicilio({ ...f, padre: { ...f.padre, nombres: 'Mario' } });

			expect(r.padre.domicilio).toBe('Av. Lima 123');
		});

		it('«Ambos» copia a padre y madre', () => {
			const base = alumno(con('padre', 'madre'));
			const r = fijarViveCon({ ...base, padre: { ...base.padre, nombres: 'Mario' }, madre: { ...base.madre, nombres: 'Rosa' } }, 'AMBOS');

			expect(r.padre.domicilio).toBe('Av. Lima 123');
			expect(r.madre.distrito).toBe('Miraflores');
		});

		it('cambiar el domicilio del alumno actualiza el de quien vive con él', () => {
			const base = alumno(con('apoderado'));
			const r = sincronizarDomicilio({ ...fijarViveCon({ ...base, apoderado: { ...base.apoderado, nombres: 'Tía Ana' } }, 'APODERADO'), domicilio: 'Jr. Nuevo 55' });

			expect(r.apoderado.domicilio).toBe('Jr. Nuevo 55');
		});

		it('sin cambios devuelve el mismo objeto (no dispara bucles)', () => {
			const f = fijarViveCon(alumno(con('padre')), 'PADRE');

			const vacia = fichaVacia(hoy);

			expect(sincronizarDomicilio(f)).toBe(f);
			expect(sincronizarDomicilio(vacia)).toBe(vacia);
		});

		it('sin «Vive con» ninguna persona toma el domicilio del alumno', () => {
			const f = alumno(con('padre'));

			expect(sincronizarDomicilio(f)).toBe(f);
			expect(f.padre.domicilio).toBe('');
		});

		it('quitar el «Vive con» deja el domicilio copiado y editable', () => {
			const base = alumno(con('padre'));
			const f = fijarViveCon(fijarViveCon({ ...base, padre: { ...base.padre, nombres: 'Mario' } }, 'PADRE'), null);

			expect(f.padre.domicilio).toBe('Av. Lima 123');
			expect(bloquesConDomicilioDelAlumno(f)).toEqual([]);
		});
	});
});
