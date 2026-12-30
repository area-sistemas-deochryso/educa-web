import { describe, expect, it } from 'vitest';

import { OPCIONES_PERIODO, aniosAlumnos, estadoDeFila, mensajeDeErrorAbrir, verboDeFila } from './fichas-alumnos.logic';

describe('fichas-alumnos.logic', () => {
	it('el filtro de periodo dice solo «Regular» y «Verano»', () => {
		expect(OPCIONES_PERIODO.map((o) => o.etiqueta)).toEqual(['Regular', 'Verano']);
	});

	describe('estadoDeFila', () => {
		it('sin ficha abierta no hay firma que mostrar', () => {
			expect(estadoDeFila({ fichaId: null, firmaEstado: null })).toEqual({ etiqueta: 'Sin ficha', severidad: 'secondary' });
		});

		it('con ficha pendiente avisa que falta firmar', () => {
			expect(estadoDeFila({ fichaId: 4, firmaEstado: 'PENDIENTE' })).toEqual({ etiqueta: 'Pendiente de firma', severidad: 'warn' });
		});

		it('con ficha firmada lo dice', () => {
			expect(estadoDeFila({ fichaId: 4, firmaEstado: 'FIRMADA' })).toEqual({ etiqueta: 'Firmada', severidad: 'success' });
		});

		it('una ficha sin estado de firma se trata como pendiente, nunca como firmada', () => {
			expect(estadoDeFila({ fichaId: 4, firmaEstado: null }).etiqueta).toBe('Pendiente de firma');
		});
	});

	it('el BE omite fichaId y firmaEstado cuando son null: ausente cuenta como sin ficha', () => {
		expect(estadoDeFila({}).etiqueta).toBe('Sin ficha');
		expect(verboDeFila({})).toBe('Abrir ficha');
	});

	it('el verbo depende de si la ficha ya existe', () => {
		expect(verboDeFila({ fichaId: null })).toBe('Abrir ficha');
		expect(verboDeFila({ fichaId: 8 })).toBe('Ver ficha');
	});

	it('ofrece el año siguiente, el actual y el anterior', () => {
		expect(aniosAlumnos(new Date(2026, 11, 21))).toEqual([2027, 2026, 2025]);
	});

	describe('mensajeDeErrorAbrir', () => {
		it('sin respuesta del servidor', () => {
			expect(mensajeDeErrorAbrir({ status: 0 })).toContain('No hubo respuesta');
		});

		it('alumno inactivo sin cargos vigentes', () => {
			expect(mensajeDeErrorAbrir({ status: 400, error: { errorCode: 'FICHA_ESTUDIANTE_INACTIVO' } })).toContain('inactivo');
		});

		it('alumno que ya no existe', () => {
			expect(mensajeDeErrorAbrir({ status: 404, error: { errorCode: 'FICHA_ESTUDIANTE_NO_ENCONTRADO' } })).toContain('ya no existe');
		});

		it('un conflicto sin código conocido pide abrirla de nuevo', () => {
			expect(mensajeDeErrorAbrir({ status: 409 })).toContain('ábrela de nuevo');
		});

		it('nunca muestra el texto crudo del servidor', () => {
			expect(mensajeDeErrorAbrir({ status: 500, error: { errorCode: 'OTRO_CODIGO' } })).toBe(
				'No se pudo abrir la ficha del alumno. Intenta de nuevo.',
			);
			expect(mensajeDeErrorAbrir(null)).toBe('No se pudo abrir la ficha del alumno. Intenta de nuevo.');
		});
	});
});
