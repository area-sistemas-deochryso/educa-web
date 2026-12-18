import { describe, expect, it } from 'vitest';
import { estadoForo } from './profesor-foro.logic';

describe('estadoForo', () => {
	it('is loading while loading, even with an old error', () => {
		expect(estadoForo({ loading: true, error: 'x', salones: 0 })).toBe('cargando');
	});

	it('is an error (not empty) when the load failed and there are no classrooms', () => {
		expect(estadoForo({ loading: false, error: 'x', salones: 0 })).toBe('error');
	});

	it('is empty only when the load worked and there are no classrooms', () => {
		expect(estadoForo({ loading: false, error: null, salones: 0 })).toBe('vacio');
	});

	it('keeps the classrooms already in the store when a refresh fails', () => {
		expect(estadoForo({ loading: false, error: 'x', salones: 2 })).toBe('listo');
	});
});
