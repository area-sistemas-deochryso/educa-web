import { describe, expect, it } from 'vitest';
import { estadoForo, iniciales, resumenSalon } from './profesor-foro.logic';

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

describe('resumenSalon', () => {
	it('joins classroom, year and student count from the server', () => {
		expect(resumenSalon({ salonDescripcion: '3ro A', anio: 2026, cantidadEstudiantes: 28 })).toBe('3ro A · 2026 · 28 estudiantes');
	});

	it('uses the singular for one student', () => {
		expect(resumenSalon({ salonDescripcion: '3ro A', anio: 2026, cantidadEstudiantes: 1 })).toBe('3ro A · 2026 · 1 estudiante');
	});

	it('omits year and count when the server has not delivered them', () => {
		expect(resumenSalon({ salonDescripcion: '3ro A', cantidadEstudiantes: 0 })).toBe('3ro A');
	});
});

describe('iniciales', () => {
	it('uses the first letters of the first two words', () => {
		expect(iniciales('Matemática II')).toBe('MI');
	});

	it('uses two letters when there is a single word', () => {
		expect(iniciales('Arte')).toBe('AR');
		expect(iniciales('  ')).toBe('');
	});
});
