import { describe, expect, it } from 'vitest';

import { etiquetaConcepto, formatCantidad, formatSoles, importeEditable, normalizarConcepto } from './pagos-lenguaje.utils';

describe('pagos-lenguaje.utils', () => {
	describe('etiquetaConcepto', () => {
		it.each([
			['Matricula', 'Matrícula'],
			['MATRICULA', 'Matrícula'],
			['Matrícula', 'Matrícula'],
			['Inscripcion', 'Inscripción'],
			['Pension', 'Pensión'],
			['PENSION', 'Pensión'],
			['Utiles', 'Útiles'],
		])('escribe «%s» como «%s»', (entrada, esperado) => {
			expect(etiquetaConcepto(entrada)).toBe(esperado);
		});

		it('deja tal cual un concepto que no conoce', () => {
			expect(etiquetaConcepto('Uniforme')).toBe('Uniforme');
		});

		it('muestra «—» si no hay concepto', () => {
			expect(etiquetaConcepto(null)).toBe('—');
			expect(etiquetaConcepto(undefined)).toBe('—');
			expect(etiquetaConcepto('  ')).toBe('—');
		});
	});

	describe('normalizarConcepto', () => {
		it('quita tildes y pasa a mayúsculas', () => {
			expect(normalizarConcepto(' Inscripción ')).toBe('INSCRIPCION');
		});
	});

	describe('formatSoles', () => {
		it('siempre con dos decimales y separador de miles', () => {
			expect(formatSoles(320)).toMatch(/^S\/\s320\.00$/);
			expect(formatSoles(1234.5)).toMatch(/^S\/\s1,234\.50$/);
		});
	});

	describe('formatCantidad', () => {
		it('separa los miles y no agrega decimales', () => {
			expect(formatCantidad(2604)).toBe('2,604');
			expect(formatCantidad(1422)).toBe('1,422');
			expect(formatCantidad(0)).toBe('0');
		});
	});

	describe('importeEditable', () => {
		it('dos decimales con punto y sin separador de miles', () => {
			expect(importeEditable(300)).toBe('300.00');
			expect(importeEditable(1234.5)).toBe('1234.50');
		});
	});
});
