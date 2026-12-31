import { describe, expect, it } from 'vitest';

import { fichaVacia, personaVacia, type FichaForm, type PersonaForm } from './ficha-form.model';
import {
	aplicarSugerencias,
	estadoLigadoDeFichaGuardada,
	estadoLigadoInicial,
	etiquetaPreguntarPor,
	textoPreguntarPor,
	origenResponsable,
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

// Desde xrepo-131 F10 el teléfono es UNO (el del apoderado): ya no sigue a «Vive con» ni al responsable. Lo único ligado es «Preguntar por».
describe('ficha-form.telefonos — sugerencias', () => {
	it('el teléfono ya no se sugiere desde la familia: solo «Preguntar por» sigue al responsable económico', () => {
		const f = ficha({ viveConRoles: ['MADRE'], responsableRoles: ['PADRE'], madre: persona('988'), padre: persona('977') });

		expect(Object.keys(sugerencias(f))).toEqual(['preguntarPor']);
		expect(sugerencias(f).preguntarPor).toEqual({ valor: 'Papá', origen: 'padre' });
		expect(etiquetaPreguntarPor(ficha(), 'madre')).toBe('Mamá');
	});

	it('con varios responsables «Preguntar por» nombra a todos y el origen es el primero con teléfono', () => {
		const f = ficha({ responsableRoles: ['PADRE', 'MADRE'], padre: persona(''), madre: persona('988') });

		expect(sugerencias(f).preguntarPor).toEqual({ valor: 'Papá y Mamá', origen: 'madre' });
		expect(origenResponsable(f)).toBe('madre');
	});

	it('«Preguntar por» con tres responsables los une con coma y «y»', () => {
		const f = ficha({ responsableRoles: ['PADRE', 'MADRE', 'APODERADO'], apoderadoParentesco: 'tía' });

		expect(textoPreguntarPor(f)).toBe('Papá, Mamá y tía');
		expect(textoPreguntarPor(ficha())).toBe('');
	});

	it('para el apoderado «Preguntar por» usa su parentesco, o «Apoderado» si no se escribió', () => {
		expect(etiquetaPreguntarPor(ficha({ apoderadoParentesco: ' tía ' }), 'apoderado')).toBe('tía');
		expect(etiquetaPreguntarPor(ficha(), 'apoderado')).toBe('Apoderado');
	});

	it('un familiar inactivo no sugiere nada', () => {
		const f = ficha({ responsableRoles: ['MADRE'], madre: persona('988'), familiaresActivos: { padre: true, madre: false, apoderado: false } });

		expect(origenResponsable(f)).toBeNull();
	});
});

describe('ficha-form.telefonos — aplicar', () => {
	it('rellena «Preguntar por» vacío y lo vincula; el teléfono del apoderado no se toca', () => {
		const f = ficha({ viveConRoles: ['MADRE'], responsableRoles: ['PADRE'], madre: persona('988'), padre: persona('977'), telefono: '911' });

		const r = paso(f, estadoLigadoInicial());

		expect(r.ficha).toMatchObject({ telefono: '911', preguntarPor: 'Papá' });
		expect(vinculosDe(r.ficha, r.estado)).toEqual({ preguntarPor: 'Padre' });
	});

	it('si cambian los responsables mientras «Preguntar por» está vinculado, lo sigue', () => {
		let r = paso(ficha({ responsableRoles: ['PADRE'], padre: persona('977') }), estadoLigadoInicial());
		r = paso({ ...r.ficha, responsableRoles: ['PADRE', 'MADRE'], madre: persona('988') }, r.estado);

		expect(r.ficha.preguntarPor).toBe('Papá y Mamá');
	});

	it('lo que la persona escribe a mano no se vuelve a tocar', () => {
		let r = paso(ficha({ responsableRoles: ['PADRE'], padre: persona('977') }), estadoLigadoInicial());
		r = paso({ ...r.ficha, preguntarPor: 'Tío Luis' }, r.estado);
		r = paso({ ...r.ficha, responsableRoles: ['MADRE'], madre: persona('988') }, r.estado);

		expect(r.ficha.preguntarPor).toBe('Tío Luis');
		expect(vinculosDe(r.ficha, r.estado).preguntarPor).toBeNull();
	});

	it('lo escrito antes de elegir al responsable tampoco se pisa', () => {
		let r = paso(ficha({ preguntarPor: 'Tío Luis' }), estadoLigadoInicial());
		r = paso({ ...r.ficha, responsableRoles: ['MADRE'], madre: persona('988') }, r.estado);

		expect(r.ficha.preguntarPor).toBe('Tío Luis');
	});

	it('devuelve los mismos objetos cuando no hay nada que cambiar', () => {
		const r = paso(ficha({ responsableRoles: ['MADRE'], madre: persona('988') }), estadoLigadoInicial());
		const otra = paso(r.ficha, r.estado);

		expect(otra.ficha).toBe(r.ficha);
		expect(otra.estado).toBe(r.estado);
	});
});

describe('ficha-form.telefonos — ficha guardada', () => {
	it('abrirla no escribe nada, ni siquiera en campos vacíos', () => {
		const f = ficha({ responsableRoles: ['MADRE'], madre: persona('988'), preguntarPor: '' });

		const r = paso(f, estadoLigadoDeFichaGuardada(f));

		expect(r.ficha).toBe(f);
	});

	it('un valor guardado que coincide con la familia la sigue; uno distinto queda como escrito a mano', () => {
		const igual = ficha({ responsableRoles: ['MADRE'], madre: persona('988'), preguntarPor: 'Mamá' });
		const distinto = ficha({ responsableRoles: ['MADRE'], madre: persona('988'), preguntarPor: 'Tío Luis' });

		expect(paso({ ...igual, responsableRoles: ['PADRE'], padre: persona('977') }, estadoLigadoDeFichaGuardada(igual)).ficha.preguntarPor).toBe('Papá');
		expect(vinculosDe(igual, estadoLigadoDeFichaGuardada(igual)).preguntarPor).toBe('Madre');
		expect(paso({ ...distinto, responsableRoles: ['PADRE'], padre: persona('977') }, estadoLigadoDeFichaGuardada(distinto)).ficha.preguntarPor).toBe('Tío Luis');
		expect(vinculosDe(distinto, estadoLigadoDeFichaGuardada(distinto)).preguntarPor).toBeNull();
	});
});
