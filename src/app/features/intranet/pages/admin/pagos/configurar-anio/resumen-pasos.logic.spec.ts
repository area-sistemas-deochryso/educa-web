import { describe, expect, it } from 'vitest';

import type { ConceptoConMontos, CuotaCronograma, ParametroAnio } from '@data/models';
import {
	resumenCronogramaGuardado,
	resumenMontosGuardados,
	resumenParametros,
	resumenesPasos,
} from './resumen-pasos.logic';

/** `formatSoles` separa «S/» con un espacio sin corte: se normaliza para comparar el texto entero. */
const plano = (s: string | null): string | null => s?.replace(/\s/g, ' ') ?? null;

const PARAMETROS: ParametroAnio = {
	anio: 2026,
	pagoMinimoPartes: 50,
	montoRecargo: 10.5,
	fechaInicial: null,
	rowVersion: 'p1',
};

const concepto = (id: number, montos: number): ConceptoConMontos => ({
	conceptoId: id,
	codigo: `C${id}`,
	nombre: `Concepto ${id}`,
	soloAlumnosNuevos: false,
	montos: Array.from({ length: montos }, (_, i) => ({
		conceptoId: id,
		nivel: null,
		monto: 100 + i,
		rowVersion: `m${id}${i}`,
	})),
});

const cuota = (numero: number, fecha: string): CuotaCronograma => ({
	numero,
	etiqueta: `Cuota ${numero}`,
	fechaVencimiento: `${fecha}T00:00:00`,
	rowVersion: `c${numero}`,
});

describe('resumen-pasos.logic', () => {
	it('parámetros: sin fila guardada no hay resumen; con fila dice los dos importes', () => {
		expect(resumenParametros(null)).toBeNull();
		expect(plano(resumenParametros(PARAMETROS))).toBe('Pago mínimo S/ 50.00 · Recargo S/ 10.50');
	});

	it('montos: cuenta los montos guardados de todos los conceptos', () => {
		expect(resumenMontosGuardados([concepto(1, 0), concepto(2, 0)])).toBeNull();
		expect(resumenMontosGuardados([concepto(1, 1), concepto(2, 0)])).toBe('1 monto guardado');
		expect(resumenMontosGuardados([concepto(1, 2), concepto(2, 3)])).toBe('5 montos guardados');
	});

	it('cronograma: primera y última fecha, sin importar el orden de llegada', () => {
		expect(resumenCronogramaGuardado([])).toBeNull();
		const texto = resumenCronogramaGuardado([
			cuota(2, '2026-04-10'),
			cuota(1, '2026-03-10'),
			cuota(3, '2026-12-11'),
		]);

		expect(texto).toContain('3 cuotas, de ');
		expect(texto).toContain('10/03/2026');
		expect(texto).toContain('11/12/2026');
	});

	it('resumenesPasos arma los tres y «Generar» no tiene uno propio', () => {
		const r = resumenesPasos({ parametros: null, conceptos: [], cuotas: [] });

		expect(r).toEqual({ parametros: null, montos: null, cronograma: null });
	});
});
