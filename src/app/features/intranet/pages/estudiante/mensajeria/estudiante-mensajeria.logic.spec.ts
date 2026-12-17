import { describe, expect, it } from 'vitest';

import { esForoDeSalon } from './estudiante-mensajeria.logic';

describe('esForoDeSalon', () => {
	const salones = ['5to A', ''];

	it('reconoce el foro del salón', () => {
		expect(esForoDeSalon('Foro: 5to A', salones)).toBe(true);
	});

	it('reconoce un foro antiguo con el guion repetido en el nombre del salón', () => {
		expect(esForoDeSalon('Foro: 1RO A - - 2026', ['1RO A - 2026'])).toBe(true);
	});

	it('un mensaje dirigido desde el foro sí admite respuesta', () => {
		expect(esForoDeSalon('Foro: trae tu ficha mañana', salones)).toBe(false);
		expect(esForoDeSalon('Foro: ', salones)).toBe(false);
		expect(esForoDeSalon('Consulta sobre la tarea', salones)).toBe(false);
	});
});
