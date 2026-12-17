import { describe, expect, it } from 'vitest';

import type { MiCargo } from '@data/models';
import {
	alternarCuota,
	esPagable,
	opcionesMedio,
	textoTopeExcedido,
	topeAplicable,
	totalSeleccion,
} from './seleccion-cuotas.logic';

function cuota(
	cargoId: number,
	ordenPago: number,
	saldo: number,
	extra: Partial<MiCargo> = {},
): MiCargo {
	return {
		concepto: 'PENSION',
		cuota: `C${cargoId}`,
		anio: 2026,
		estado: 'Pendiente',
		mensaje: null,
		detalle: { vencimiento: '2026-03-31', montoAPagar: saldo, pagado: 0, recargo: 0, saldo },
		cargoId,
		ordenPago,
		...extra,
	};
}

const A = cuota(1, 1, 100);
const B = cuota(2, 2, 100);
const C = cuota(3, 3, 100);
const CARGOS = [A, B, C];

describe('seleccion-cuotas.logic', () => {
	it('no se marca una cuota si hay una anterior sin marcar', () => {
		expect([...alternarCuota(CARGOS, new Set(), 2)]).toEqual([]);
		expect([...alternarCuota(CARGOS, new Set([1]), 3)]).toEqual([1]);
		expect([...alternarCuota(CARGOS, new Set([1]), 2)]).toEqual([1, 2]);
	});

	it('desmarcar una cuota desmarca también las posteriores', () => {
		expect([...alternarCuota(CARGOS, new Set([1, 2, 3]), 2)]).toEqual([1]);
	});

	it('las cuotas con el mismo orden son independientes', () => {
		const par = [cuota(1, 1, 50), cuota(2, 1, 50), cuota(3, 2, 50)];
		expect([...alternarCuota(par, new Set(), 2)]).toEqual([2]);
		// La de orden 2 exige las dos de orden 1.
		expect([...alternarCuota(par, new Set([2]), 3)]).toEqual([2]);
		expect([...alternarCuota(par, new Set([1, 2]), 3)]).toEqual([1, 2, 3]);
	});

	it('una cuota en revisión, saldada o sin ids no es pagable ni se marca', () => {
		const revision = cuota(9, 1, 0, {
			estado: 'EnRevision',
			detalle: null,
			cargoId: null,
			ordenPago: null,
		});
		const saldada = cuota(8, 1, 0, { estado: 'Pagado' });
		expect(esPagable(revision)).toBe(false);
		expect(esPagable(saldada)).toBe(false);
		expect([...alternarCuota([revision, A], new Set(), 9)]).toEqual([]);
	});

	it('suma los saldos sin error de coma flotante', () => {
		const cargos = [cuota(1, 1, 0.1), cuota(2, 2, 0.2)];
		expect(totalSeleccion(cargos, new Set([1, 2]))).toBe(0.3);
	});

	describe('Yape y Plin', () => {
		const tope = [{ anio: 2026, monto: 500 }];

		it('con el total igual al tope se ofrecen; con uno más, no', () => {
			expect(opcionesMedio(500, 500).find((o) => o.medio === 'YAPE')?.habilitado).toBe(true);
			expect(opcionesMedio(500.01, 500).find((o) => o.medio === 'PLIN')?.habilitado).toBe(
				false,
			);
			expect(opcionesMedio(500.01, 500).find((o) => o.medio === 'TARJETA')?.habilitado).toBe(
				true,
			);
		});

		it('sin tope para el año de la cuota no se ofrecen (nunca se inventa uno)', () => {
			const otroAnio = [cuota(1, 1, 50, { anio: 2027 })];
			expect(topeAplicable(otroAnio, new Set([1]), tope)).toBeNull();
			expect(opcionesMedio(50, null).find((o) => o.medio === 'YAPE')?.habilitado).toBe(false);
		});

		it('con cuotas de varios años rige el menor tope', () => {
			const cargos = [cuota(1, 1, 50, { anio: 2026 }), cuota(2, 2, 50, { anio: 2027 })];
			const topes = [
				{ anio: 2026, monto: 500 },
				{ anio: 2027, monto: 300 },
			];
			expect(topeAplicable(cargos, new Set([1, 2]), topes)).toBe(300);
		});

		it('el texto del tope no habla de comisión ni de recargo', () => {
			const t = textoTopeExcedido(500, 650, (n) => `S/ ${n}`);
			expect(t).toContain('S/ 500');
			expect(t).toContain('S/ 650');
			expect(t.toLowerCase()).not.toMatch(/comisi|recargo|cargo/);
		});
	});
});
