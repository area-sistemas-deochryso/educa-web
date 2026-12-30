import { describe, expect, it } from 'vitest';

import { fichaVacia, personaVacia, type FichaForm, type PersonaForm } from './ficha-form.model';
import {
	aplicarSugerencias,
	estadoLigadoDeFichaGuardada,
	estadoLigadoInicial,
	etiquetaPreguntarPor,
	textoPreguntarPor,
	origenResponsable,
	origenTelefonoAlumno,
	sugerencias,
	vinculosDe,
	type EstadoLigado,
} from './ficha-form.telefonos';

const hoy = new Date(2026, 11, 2);
const persona = (telefono: string): PersonaForm => ({ ...personaVacia(), telefono });
const ficha = (parcial: Partial<FichaForm> = {}): FichaForm => ({
	...fichaVacia(hoy),
	familiaresActivos: { padre: true, madre: true, apoderado: true },
	...parcial,
});

/** Aplica y devuelve ficha + estado, como lo haría el efecto del facade. */
const paso = (f: FichaForm, e: EstadoLigado) => aplicarSugerencias(f, e);

describe('ficha-form.telefonos — sugerencias', () => {
	it('el teléfono del alumno viene de con quien vive', () => {
		const f = ficha({ viveConRoles: ['MADRE'], madre: persona('988'), padre: persona('977') });

		expect(origenTelefonoAlumno(f)).toBe('madre');
		expect(sugerencias(f).telefono).toEqual({ valor: '988', origen: 'madre' });
	});

	it('con varios en «Vive con» se usa el primero que tenga teléfono (padre, madre, apoderado)', () => {
		expect(sugerencias(ficha({ viveConRoles: ['PADRE', 'MADRE'], padre: persona('977'), madre: persona('988') })).telefono.valor).toBe('977');
		expect(sugerencias(ficha({ viveConRoles: ['PADRE', 'MADRE'], padre: persona(''), madre: persona('988') })).telefono).toEqual({ valor: '988', origen: 'madre' });
		expect(sugerencias(ficha({ viveConRoles: ['PADRE', 'MADRE'], padre: persona(''), madre: persona('') })).telefono.valor).toBe('');
	});

	it('el teléfono de emergencia y «Preguntar por» vienen del responsable económico', () => {
		const f = ficha({ responsableRoles: ['PADRE'], padre: persona('977') });

		expect(sugerencias(f).telefonoEmergencia).toEqual({ valor: '977', origen: 'padre' });
		expect(sugerencias(f).preguntarPor).toEqual({ valor: 'Papá', origen: 'padre' });
		expect(etiquetaPreguntarPor(ficha(), 'madre')).toBe('Mamá');
	});

	it('con varios responsables, el teléfono de emergencia es el del primero con teléfono y «Preguntar por» nombra a todos', () => {
		const f = ficha({ responsableRoles: ['PADRE', 'MADRE'], padre: persona(''), madre: persona('988') });

		expect(sugerencias(f).telefonoEmergencia).toEqual({ valor: '988', origen: 'madre' });
		expect(sugerencias(f).preguntarPor).toEqual({ valor: 'Papá y Mamá', origen: 'madre' });
		expect(origenResponsable(f)).toBe('madre');
	});

	it('«Preguntar por» con tres responsables los une con coma y «y»', () => {
		const f = ficha({ responsableRoles: ['PADRE', 'MADRE', 'APODERADO'], apoderadoParentesco: 'tía' });

		expect(textoPreguntarPor(f)).toBe('Papá, Mamá y tía');
		expect(textoPreguntarPor(ficha())).toBe('');
	});

	it('con varios en «Vive con» y ninguno con teléfono, el origen es el primero', () => {
		const f = ficha({ viveConRoles: ['MADRE', 'APODERADO'], madre: persona(''), apoderado: persona('') });

		expect(origenTelefonoAlumno(f)).toBe('madre');
		expect(sugerencias(f).telefono.valor).toBe('');
	});

	it('para el apoderado «Preguntar por» usa su parentesco, o «Apoderado» si no se escribió', () => {
		expect(etiquetaPreguntarPor(ficha({ apoderadoParentesco: ' tía ' }), 'apoderado')).toBe('tía');
		expect(etiquetaPreguntarPor(ficha(), 'apoderado')).toBe('Apoderado');
	});

	it('un familiar inactivo no sugiere nada', () => {
		const f = ficha({ viveConRoles: ['MADRE'], responsableRoles: ['MADRE'], madre: persona('988'), familiaresActivos: { padre: true, madre: false, apoderado: false } });

		expect(origenTelefonoAlumno(f)).toBeNull();
		expect(origenResponsable(f)).toBeNull();
	});
});

describe('ficha-form.telefonos — aplicar', () => {
	it('rellena los campos vacíos y los vincula', () => {
		const f = ficha({ viveConRoles: ['MADRE'], responsableRoles: ['PADRE'], madre: persona('988'), padre: persona('977') });

		const r = paso(f, estadoLigadoInicial());

		expect(r.ficha).toMatchObject({ telefono: '988', telefonoEmergencia: '977', preguntarPor: 'Papá' });
		expect(vinculosDe(r.ficha, r.estado)).toEqual({ telefono: 'Madre', telefonoEmergencia: 'Padre', preguntarPor: 'Padre' });
	});

	it('si el teléfono de la persona cambia mientras está vinculado, el del alumno lo sigue (también al vaciarlo)', () => {
		let r = paso(ficha({ viveConRoles: ['MADRE'], madre: persona('988') }), estadoLigadoInicial());
		r = paso({ ...r.ficha, madre: persona('955') }, r.estado);
		expect(r.ficha.telefono).toBe('955');

		r = paso({ ...r.ficha, madre: persona('') }, r.estado);
		expect(r.ficha.telefono).toBe('');
		r = paso({ ...r.ficha, madre: persona('944') }, r.estado);
		expect(r.ficha.telefono).toBe('944');
	});

	it('lo que la persona escribe a mano no se vuelve a tocar', () => {
		let r = paso(ficha({ viveConRoles: ['MADRE'], madre: persona('988') }), estadoLigadoInicial());
		r = paso({ ...r.ficha, telefono: '911' }, r.estado);
		r = paso({ ...r.ficha, madre: persona('955') }, r.estado);

		expect(r.ficha.telefono).toBe('911');
		expect(vinculosDe(r.ficha, r.estado).telefono).toBeNull();
	});

	it('lo escrito antes de elegir con quién vive tampoco se pisa', () => {
		let r = paso(ficha({ telefono: '911' }), estadoLigadoInicial());
		r = paso({ ...r.ficha, viveConRoles: ['MADRE'], madre: persona('988') }, r.estado);

		expect(r.ficha.telefono).toBe('911');
	});

	it('vaciar a mano un campo rellenado solo lo deja vacío', () => {
		let r = paso(ficha({ viveConRoles: ['MADRE'], madre: persona('988') }), estadoLigadoInicial());
		r = paso({ ...r.ficha, telefono: '' }, r.estado);
		r = paso({ ...r.ficha, madre: persona('955') }, r.estado);

		expect(r.ficha.telefono).toBe('');
	});

	it('con «Ambos» sigue al padre en cuanto este tiene teléfono', () => {
		let r = paso(ficha({ viveConRoles: ['PADRE', 'MADRE'], madre: persona('988') }), estadoLigadoInicial());
		expect(r.ficha.telefono).toBe('988');

		r = paso({ ...r.ficha, padre: persona('977') }, r.estado);
		expect(r.ficha.telefono).toBe('977');
		expect(vinculosDe(r.ficha, r.estado).telefono).toBe('Padre');
	});

	it('devuelve los mismos objetos cuando no hay nada que cambiar', () => {
		const r = paso(ficha({ viveConRoles: ['MADRE'], madre: persona('988') }), estadoLigadoInicial());
		const otra = paso(r.ficha, r.estado);

		expect(otra.ficha).toBe(r.ficha);
		expect(otra.estado).toBe(r.estado);
	});
});

describe('ficha-form.telefonos — ficha guardada', () => {
	it('abrirla no escribe nada, ni siquiera en campos vacíos', () => {
		const f = ficha({ viveConRoles: ['MADRE'], madre: persona('988'), telefono: '' });

		const r = paso(f, estadoLigadoDeFichaGuardada(f));

		expect(r.ficha).toBe(f);
	});

	it('un campo vacío de una ficha guardada sí se rellena cuando cambia el teléfono de la persona', () => {
		const f = ficha({ viveConRoles: ['MADRE'], madre: persona('988'), telefono: '' });
		const e = estadoLigadoDeFichaGuardada(f);

		const r = paso({ ...f, madre: persona('955') }, e);

		expect(r.ficha.telefono).toBe('955');
	});

	it('un valor guardado que coincide con la familia la sigue; uno distinto queda como escrito a mano', () => {
		const igual = ficha({ viveConRoles: ['MADRE'], madre: persona('988'), telefono: '988' });
		const distinto = ficha({ viveConRoles: ['MADRE'], madre: persona('988'), telefono: '911' });

		expect(paso({ ...igual, madre: persona('955') }, estadoLigadoDeFichaGuardada(igual)).ficha.telefono).toBe('955');
		expect(vinculosDe(igual, estadoLigadoDeFichaGuardada(igual)).telefono).toBe('Madre');
		expect(paso({ ...distinto, madre: persona('955') }, estadoLigadoDeFichaGuardada(distinto)).ficha.telefono).toBe('911');
		expect(vinculosDe(distinto, estadoLigadoDeFichaGuardada(distinto)).telefono).toBeNull();
	});
});
