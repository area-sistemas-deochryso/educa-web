import { describe, expect, it } from 'vitest';

import {
	adoptarDomicilioDeFamiliar,
	ajustarFamilia,
	bloquesActivos,
	bloquesConDomicilioDelAlumno,
	fijarFamiliar,
	alternarResponsable,
	alternarViveCon,
	opcionesResponsable,
	opcionesViveCon,
	responsablesActivos,
	sincronizarDomicilio,
	viveConActivos,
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

		it('«Vive con» ofrece un rol por cada familiar activo, en el orden del papel', () => {
			expect(opcionesViveCon(con('padre'))).toEqual(['PADRE']);
			expect(opcionesViveCon(con('padre', 'madre'))).toEqual(['PADRE', 'MADRE']);
			expect(opcionesViveCon(con('madre', 'apoderado'))).toEqual(['MADRE', 'APODERADO']);
			expect(opcionesViveCon(con('apoderado', 'padre', 'madre'))).toEqual(['PADRE', 'MADRE', 'APODERADO']);
		});

		it('el responsable se elige solo entre los activos', () => {
			expect(opcionesResponsable(con('madre', 'apoderado'))).toEqual(['MADRE', 'APODERADO']);
		});

		it('los bloques activos salen en el orden del papel', () => {
			expect(bloquesActivos(con('apoderado', 'padre'))).toEqual(['padre', 'apoderado']);
		});
	});

	describe('marcar y desmarcar (selección múltiple)', () => {
		it('un «Vive con» sin su familiar activo se ignora', () => {
			const f = fichaVacia(hoy);

			expect(alternarViveCon(f, 'PADRE')).toBe(f);
			expect(alternarViveCon(con('padre'), 'MADRE').viveConRoles).toEqual([]);
			expect(alternarViveCon(con('padre'), 'PADRE').viveConRoles).toEqual(['PADRE']);
		});

		it('se pueden marcar varios y quedan en el orden padre, madre, apoderado', () => {
			let f = con('padre', 'madre', 'apoderado');
			f = alternarViveCon(alternarViveCon(f, 'APODERADO'), 'PADRE');

			expect(f.viveConRoles).toEqual(['PADRE', 'APODERADO']);
			expect(alternarViveCon(f, 'PADRE').viveConRoles).toEqual(['APODERADO']);
		});

		it('un responsable fuera de los activos se ignora; los activos se marcan y desmarcan', () => {
			expect(alternarResponsable(fichaVacia(hoy), 'PADRE').responsableRoles).toEqual([]);
			const f = alternarResponsable(alternarResponsable(con('padre', 'madre'), 'MADRE'), 'PADRE');

			expect(f.responsableRoles).toEqual(['PADRE', 'MADRE']);
			expect(alternarResponsable(f, 'MADRE').responsableRoles).toEqual(['PADRE']);
		});

		it('apagar a un familiar lo quita de «Vive con» y del responsable, y conserva lo escrito', () => {
			let f = con('padre', 'madre');
			f = { ...f, padre: { ...personaVacia(), nombres: 'Mario' } };
			f = alternarResponsable(alternarViveCon(alternarViveCon(f, 'PADRE'), 'MADRE'), 'PADRE');

			const apagado = fijarFamiliar(f, 'padre', false);

			expect(apagado.viveConRoles).toEqual(['MADRE']);
			expect(apagado.responsableRoles).toEqual([]);
			expect(apagado.padre.nombres).toBe('Mario');
		});

		it('apagar a otro familiar no toca los roles que siguen siendo válidos', () => {
			const f = fijarFamiliar(alternarViveCon(con('padre', 'apoderado'), 'PADRE'), 'apoderado', false);

			expect(f.viveConRoles).toEqual(['PADRE']);
		});

		it('ajustarFamilia devuelve el mismo objeto si los roles ya son coherentes', () => {
			const f = alternarViveCon(con('padre'), 'PADRE');

			expect(ajustarFamilia(f)).toBe(f);
		});

		it('los roles efectivos ignoran a los familiares inactivos', () => {
			const f: FichaForm = { ...con('padre'), viveConRoles: ['PADRE', 'MADRE'], responsableRoles: ['MADRE'] };

			expect(viveConActivos(f)).toEqual(['PADRE']);
			expect(responsablesActivos(f)).toEqual([]);
		});
	});

	describe('domicilio compartido (INV-PG34)', () => {
		const alumno = (f: FichaForm): FichaForm => ({
			...f, domicilio: 'Av. Lima 123', departamento: 'Lima', provincia: 'Lima', distrito: 'Miraflores', ubigeo: '150122',
		});

		it('al elegir «Vive con» copia el domicilio del alumno a esa persona y deja el de la otra', () => {
			let f = alumno(con('padre', 'madre'));
			f = { ...f, padre: { ...f.padre, domicilio: 'Calle propia 9' }, madre: { ...f.madre, domicilio: 'Otra 5' } };

			const r = alternarViveCon(f, 'MADRE');

			expect(r.madre).toMatchObject({ domicilio: 'Av. Lima 123', departamento: 'Lima', provincia: 'Lima', distrito: 'Miraflores', ubigeo: '150122' });
			expect(r.padre.domicilio).toBe('Calle propia 9');
			expect(bloquesConDomicilioDelAlumno(r)).toEqual(['madre']);
		});

		it('una persona totalmente vacía no hereda el domicilio (así guardar no le exige nombres)', () => {
			const r = alternarViveCon(alumno(con('padre')), 'PADRE');

			expect(r.padre.domicilio).toBe('');
			expect(r.padre.distrito).toBe('');
		});

		it('apenas la persona tiene algún dato, hereda el domicilio del alumno', () => {
			const f = alternarViveCon(alumno(con('padre')), 'PADRE');
			const r = sincronizarDomicilio({ ...f, padre: { ...f.padre, nombres: 'Mario' } });

			expect(r.padre.domicilio).toBe('Av. Lima 123');
		});

		it('con varios marcados copia el domicilio a todos ellos y deja al que no vive con el alumno', () => {
			const base = alumno(con('padre', 'madre', 'apoderado'));
			const conDatos = {
				...base,
				padre: { ...base.padre, nombres: 'Mario' },
				madre: { ...base.madre, nombres: 'Rosa' },
				apoderado: { ...base.apoderado, nombres: 'Ana', domicilio: 'Propia 1' },
			};
			const r = alternarViveCon(alternarViveCon(conDatos, 'PADRE'), 'MADRE');

			expect(r.padre.domicilio).toBe('Av. Lima 123');
			expect(r.madre.distrito).toBe('Miraflores');
			expect(r.apoderado.domicilio).toBe('Propia 1');
			expect(bloquesConDomicilioDelAlumno(r)).toEqual(['padre', 'madre']);
		});

		it('cambiar el domicilio del alumno actualiza el de quien vive con él', () => {
			const base = alumno(con('apoderado'));
			const r = sincronizarDomicilio({ ...alternarViveCon({ ...base, apoderado: { ...base.apoderado, nombres: 'Tía Ana' } }, 'APODERADO'), domicilio: 'Jr. Nuevo 55' });

			expect(r.apoderado.domicilio).toBe('Jr. Nuevo 55');
		});

		it('sin cambios devuelve el mismo objeto (no dispara bucles)', () => {
			const f = alternarViveCon(alumno(con('padre')), 'PADRE');

			const vacia = fichaVacia(hoy);

			expect(sincronizarDomicilio(f)).toBe(f);
			expect(sincronizarDomicilio(vacia)).toBe(vacia);
		});

		it('al revés (xrepo-131 F10): si el alumno no tiene domicilio y el familiar sí, al marcar «Vive con» el alumno toma el del familiar', () => {
			const base = con('madre');
			const f = { ...base, madre: { ...base.madre, nombres: 'Rosa', domicilio: 'Calle Madre 7', departamento: 'Lima', provincia: 'Lima', distrito: 'Surco', ubigeo: '150140' } };

			const r = alternarViveCon(f, 'MADRE');

			expect(r).toMatchObject({ domicilio: 'Calle Madre 7', departamento: 'Lima', provincia: 'Lima', distrito: 'Surco', ubigeo: '150140' });
			expect(r.madre.domicilio).toBe('Calle Madre 7');
		});

		it('si ambos tienen domicilio, manda el del alumno (el servidor exige que coincidan)', () => {
			const base = alumno(con('madre'));
			const f = { ...base, madre: { ...base.madre, nombres: 'Rosa', domicilio: 'Calle Madre 7' } };

			const r = alternarViveCon(f, 'MADRE');

			expect(r.domicilio).toBe('Av. Lima 123');
			expect(r.madre.domicilio).toBe('Av. Lima 123');
		});

		it('con varios en «Vive con» el alumno toma el domicilio del primero que tenga (padre, madre, apoderado)', () => {
			const base = con('padre', 'madre');
			const f = {
				...base,
				padre: { ...base.padre, nombres: 'Mario' },
				madre: { ...base.madre, nombres: 'Rosa', domicilio: 'Calle Madre 7' },
				viveConRoles: ['PADRE' as const, 'MADRE' as const],
			};

			expect(adoptarDomicilioDeFamiliar(f).domicilio).toBe('Calle Madre 7');
		});

		it('no toma el domicilio de quien no vive con el alumno, ni cambia nada si el alumno ya tiene uno', () => {
			const base = con('madre');
			const sinVivir = { ...base, madre: { ...base.madre, nombres: 'Rosa', domicilio: 'Calle Madre 7' } };
			const conAlumno = alumno(sinVivir);

			expect(adoptarDomicilioDeFamiliar(sinVivir)).toBe(sinVivir);
			expect(adoptarDomicilioDeFamiliar({ ...conAlumno, viveConRoles: ['MADRE'] })).toEqual({ ...conAlumno, viveConRoles: ['MADRE'] });
		});

		it('abrir una ficha (ajustarFamilia) también lo deja coherente: el alumno sin domicilio toma el de su familiar', () => {
			const base = con('padre');
			const f = { ...base, viveConRoles: ['PADRE' as const], padre: { ...base.padre, nombres: 'Mario', domicilio: 'Av. Padre 1', distrito: 'Surco' } };

			expect(ajustarFamilia(f)).toMatchObject({ domicilio: 'Av. Padre 1', distrito: 'Surco' });
		});

		it('sin «Vive con» ninguna persona toma el domicilio del alumno', () => {
			const f = alumno(con('padre'));

			expect(sincronizarDomicilio(f)).toBe(f);
			expect(f.padre.domicilio).toBe('');
		});

		it('quitar el «Vive con» deja el domicilio copiado y editable', () => {
			const base = alumno(con('padre'));
			const f = alternarViveCon(alternarViveCon({ ...base, padre: { ...base.padre, nombres: 'Mario' } }, 'PADRE'), 'PADRE');

			expect(f.padre.domicilio).toBe('Av. Lima 123');
			expect(bloquesConDomicilioDelAlumno(f)).toEqual([]);
		});
	});
});
