import { describe, expect, it } from 'vitest';

import {
	OPCIONES_SITUACION,
	documentoVisible,
	esEditable,
	mensajeDeErrorFicha,
	opcionesAnio,
} from './fichas-lista.logic';

describe('fichas-lista.logic', () => {
	describe('opcionesAnio', () => {
		it('ofrece «Todos los años», el siguiente, el actual y los dos anteriores', () => {
			const opciones = opcionesAnio(new Date(2026, 11, 2));

			expect(opciones.map((o) => o.valor)).toEqual([null, 2027, 2026, 2025, 2024]);
			expect(opciones[0].etiqueta).toBe('Todos los años');
		});
	});

	describe('OPCIONES_SITUACION', () => {
		it('empieza por «todas» y sigue con las tres situaciones del contrato', () => {
			expect(OPCIONES_SITUACION.map((o) => o.valor)).toEqual([null, 'EN_PROCESO', 'PROMOVIDO', 'DESCARTADO']);
		});
	});

	describe('esEditable', () => {
		it('solo una ficha en proceso se edita', () => {
			expect(esEditable('EN_PROCESO')).toBe(true);
			expect(esEditable('PROMOVIDO')).toBe(false);
			expect(esEditable('DESCARTADO')).toBe(false);
		});
	});

	describe('documentoVisible', () => {
		it('antepone el tipo al número', () => {
			expect(documentoVisible('DNI', '12345678')).toBe('DNI 12345678');
			expect(documentoVisible('CE', ' 001234567 ')).toBe('CE 001234567');
			expect(documentoVisible('OTRO', 'AB12')).toBe('Doc. AB12');
		});

		it('devuelve null sin tipo o sin número, sin inventar un guion', () => {
			expect(documentoVisible(null, '12345678')).toBeNull();
			expect(documentoVisible('DNI', null)).toBeNull();
			expect(documentoVisible('DNI', '   ')).toBeNull();
		});
	});

	describe('mensajeDeErrorFicha', () => {
		it('traduce los códigos conocidos y no muestra el texto crudo del servidor', () => {
			const err = { status: 400, error: { errorCode: 'FICHA_PROMOVIDA_NO_MODIFICABLE' } };

			expect(mensajeDeErrorFicha(err, 'descartar')).toBe('La ficha ya se promovió a estudiante: no se puede cambiar.');
		});

		it('explica por qué no se reabre una ficha cuyo documento ya es de un estudiante', () => {
			const err = { status: 400, error: { errorCode: 'FICHA_POSTULANTE_ES_ESTUDIANTE' } };

			expect(mensajeDeErrorFicha(err, 'reabrir')).toContain('ya pertenece a un estudiante activo');
		});

		it('trata cualquier 409 como competencia', () => {
			expect(mensajeDeErrorFicha({ status: 409, error: { errorCode: 'CONCURRENCY_CONFLICT' } }, 'descartar')).toContain(
				'al mismo tiempo',
			);
		});

		it('sin respuesta (status 0) pide revisar antes de repetir', () => {
			expect(mensajeDeErrorFicha({ status: 0 }, 'reabrir')).toContain('antes de repetir');
		});

		it('usa un mensaje genérico por acción cuando el código no se conoce', () => {
			expect(mensajeDeErrorFicha({ status: 500, error: { errorCode: 'X' } }, 'descartar')).toBe(
				'No se pudo descartar la ficha. Intenta de nuevo.',
			);
			expect(mensajeDeErrorFicha(null, 'reabrir')).toBe('No se pudo reabrir la ficha. Intenta de nuevo.');
		});
	});
});
