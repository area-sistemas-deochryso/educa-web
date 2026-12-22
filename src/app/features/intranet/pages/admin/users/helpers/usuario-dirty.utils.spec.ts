import { describe, expect, it } from 'vitest';

import { isUsuarioFormDirty } from './usuario-dirty.utils';

describe('isUsuarioFormDirty', () => {
	const base = { dni: '12345678', nombres: 'ANA', apellidos: 'RUIZ', correo: 'ana@test.com', estado: true };

	it('is clean when nothing changed', () => {
		expect(isUsuarioFormDirty(base, { ...base }, true)).toBe(false);
	});

	it('detects an edited field', () => {
		expect(isUsuarioFormDirty(base, { ...base, correo: 'otro@test.com' }, true)).toBe(true);
	});

	it('treats undefined, null and empty string as the same', () => {
		expect(isUsuarioFormDirty({ ...base, telefono: undefined }, { ...base, telefono: '' }, true)).toBe(false);
	});

	it('ignores grado and seccion (derived from the salon)', () => {
		expect(isUsuarioFormDirty(base, { ...base, grado: '5to', seccion: 'A' }, true)).toBe(false);
	});

	it('ignores the order of salones', () => {
		const a = { ...base, salones: [{ salonId: 1, esTutor: false }, { salonId: 2, esTutor: true }] };
		const b = { ...base, salones: [{ salonId: 2, esTutor: true }, { salonId: 1, esTutor: false }] };
		expect(isUsuarioFormDirty(a, b, true)).toBe(false);
	});

	it('detects a changed tutor flag', () => {
		const a = { ...base, salones: [{ salonId: 1, esTutor: false }] };
		const b = { ...base, salones: [{ salonId: 1, esTutor: true }] };
		expect(isUsuarioFormDirty(a, b, true)).toBe(true);
	});

	it('on a new person ignores values the form fills by itself', () => {
		expect(isUsuarioFormDirty({}, { rol: 'Estudiante', sedeId: 1, contrasena: 'X', estado: true }, false)).toBe(false);
	});

	it('on a new person detects typed data', () => {
		expect(isUsuarioFormDirty({}, { nombres: 'ANA' }, false)).toBe(true);
	});
});
