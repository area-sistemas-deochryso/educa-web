import { groupByModulo, moduloKey, moduloLabel } from './permisos-modulo';

describe('moduloKey', () => {
	it('ignora tildes, mayúsculas y espacios', () => {
		expect(moduloKey('Académico')).toBe('academico');
		expect(moduloKey(' ACADEMICO ')).toBe('academico');
	});
});

describe('moduloLabel', () => {
	it('unifica las variantes con la etiqueta con tilde', () => {
		expect(moduloLabel('Academico')).toBe('Académico');
		expect(moduloLabel('académico')).toBe('Académico');
	});

	it('capitaliza módulos sin etiqueta conocida', () => {
		expect(moduloLabel('profesor')).toBe('Profesor');
		expect(moduloLabel('ADMIN')).toBe('Admin');
	});
});

describe('groupByModulo', () => {
	it('cuenta una sola vez las variantes del mismo módulo y ordena por etiqueta', () => {
		const items = [
			{ id: 1, modulo: 'Academico' },
			{ id: 2, modulo: 'Académico' },
			{ id: 3, modulo: 'admin' },
		];
		const groups = groupByModulo(items);
		expect(groups.map((g) => g.label)).toEqual(['Académico', 'Admin']);
		expect(groups[0].items.map((i) => i.id)).toEqual([1, 2]);
	});

	it('lista vacía da cero grupos', () => {
		expect(groupByModulo([])).toEqual([]);
	});
});
