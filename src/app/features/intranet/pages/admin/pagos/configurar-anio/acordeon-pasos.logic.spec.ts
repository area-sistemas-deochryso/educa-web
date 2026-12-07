import { describe, expect, it } from 'vitest';

import {
	abrirPaso,
	conservarSinGuardar,
	lecturaTerminada,
	pasosAlEntrar,
} from './acordeon-pasos.logic';
import type { PasoAnio } from './configurar-anio.logic';

const paso = (numero: PasoAnio['numero'], extra: Partial<PasoAnio> = {}): PasoAnio => ({
	numero,
	titulo: `Paso ${numero}`,
	clave: (['parametros', 'montos', 'cronograma', 'generar'] as const)[numero - 1],
	estado: 'listo',
	etiqueta: 'Listo',
	severidad: 'success',
	detalle: '',
	actual: false,
	...extra,
});

describe('acordeon-pasos.logic', () => {
	describe('pasosAlEntrar', () => {
		it('abre solo el paso que la guía marca como el que sigue', () => {
			const pasos = [paso(1), paso(2, { estado: 'pendiente', actual: true }), paso(3), paso(4)];

			expect(pasosAlEntrar(pasos)).toEqual(['montos']);
		});

		it('con los tres primeros listos, abre «Generar cargos»', () => {
			const pasos = [paso(1), paso(2), paso(3), paso(4, { estado: 'disponible', actual: true })];

			expect(pasosAlEntrar(pasos)).toEqual(['generar']);
		});
	});

	describe('lecturaTerminada', () => {
		it('espera mientras alguna sección carga: «el que sigue» todavía no es confiable', () => {
			expect(lecturaTerminada([paso(1), paso(2, { estado: 'cargando' })])).toBe(false);
			expect(lecturaTerminada([paso(1), paso(2, { estado: 'error' })])).toBe(true);
		});
	});

	describe('conservarSinGuardar', () => {
		it('devuelve a la lista un paso con cambios que la persona intentó plegar', () => {
			expect(conservarSinGuardar(['generar'], ['montos'])).toEqual(['montos', 'generar']);
		});

		it('respeta el orden de los pasos y no repite', () => {
			expect(
				conservarSinGuardar(['cronograma', 'parametros', 'montos'], ['montos', 'parametros']),
			).toEqual(['parametros', 'montos', 'cronograma']);
		});

		it('ignora lo que no es un paso', () => {
			expect(conservarSinGuardar(['otro', 'montos'], [])).toEqual(['montos']);
		});
	});

	describe('abrirPaso', () => {
		it('agrega el paso en su lugar y no duplica uno ya abierto', () => {
			expect(abrirPaso(['generar'], 'montos')).toEqual(['montos', 'generar']);
			expect(abrirPaso(['montos'], 'montos')).toEqual(['montos']);
		});
	});
});
