import { describe, expect, it } from 'vitest';

import type { PasoAnio } from './configurar-anio.logic';
import { lecturaTerminada, pasoInicial, pasosListos, textoProgreso } from './paso-activo.logic';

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

describe('paso-activo.logic', () => {
	describe('pasoInicial', () => {
		it('muestra el paso que la guía marca como el que sigue', () => {
			const pasos = [paso(1), paso(2, { estado: 'pendiente', actual: true }), paso(3), paso(4)];

			expect(pasoInicial(pasos)).toBe('montos');
		});

		it('con los tres primeros listos, muestra «Generar cargos»', () => {
			const pasos = [paso(1), paso(2), paso(3), paso(4, { estado: 'disponible', actual: true })];

			expect(pasoInicial(pasos)).toBe('generar');
		});

		it('sin ninguno marcado, empieza por el primero', () => {
			expect(pasoInicial([paso(1), paso(2)])).toBe('parametros');
		});
	});

	describe('lecturaTerminada', () => {
		it('espera mientras alguna sección carga: «el que sigue» todavía no es confiable', () => {
			expect(lecturaTerminada([paso(1), paso(2, { estado: 'cargando' })])).toBe(false);
		});

		it('termina cuando ninguna carga, aunque alguna haya fallado', () => {
			expect(lecturaTerminada([paso(1), paso(2, { estado: 'error' })])).toBe(true);
		});
	});

	describe('progreso', () => {
		const pasos = [
			paso(1),
			paso(2, { estado: 'incompleto' }),
			paso(3, { estado: 'sin-guardar' }),
			paso(4, { estado: 'bloqueado' }),
		];

		it('cuenta «Listo» y «Hecho»; un paso incompleto, sin guardar o bloqueado no cuenta', () => {
			expect(pasosListos(pasos)).toBe(1);
			expect(pasosListos([paso(1), paso(2), paso(3), paso(4, { estado: 'hecho' })])).toBe(4);
		});

		it('lo dice como «N de 4 pasos listos»', () => {
			expect(textoProgreso(pasos)).toBe('1 de 4 pasos listos');
		});
	});
});
