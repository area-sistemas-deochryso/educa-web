import { describe, expect, it } from 'vitest';

import type { QuienDebeCuota } from '@data/models';
import { resumenCuotas } from './quienes-deben-cuotas.logic';

function cuota(concepto: string, cargoId = 1): QuienDebeCuota {
	return { cargoId, concepto, cuota: 'Marzo', vencimiento: '2026-03-31', diasAtraso: 10, saldo: 325, recargo: 5 };
}

describe('resumenCuotas', () => {
	it('con un solo concepto lo muestra una vez, con tilde, y cuenta las cuotas', () => {
		const r = resumenCuotas([cuota('PENSION', 1), cuota('PENSION', 2), cuota('PENSION', 3)]);
		expect(r.conceptoUnico).toBe('Pensión');
		expect(r.titulo).toBe('Pensión · 3 cuotas vencidas');
	});

	it('usa el singular con una cuota', () => {
		expect(resumenCuotas([cuota('PENSION')]).titulo).toBe('Pensión · 1 cuota vencida');
	});

	it('con conceptos mezclados no elige uno: la columna «Concepto» sigue haciendo falta', () => {
		const r = resumenCuotas([cuota('PENSION', 1), cuota('MATRICULA', 2)]);
		expect(r.conceptoUnico).toBeNull();
		expect(r.titulo).toBe('2 cuotas vencidas');
	});

	it('un concepto vacío no se presenta como concepto único', () => {
		expect(resumenCuotas([cuota(''), cuota('')]).conceptoUnico).toBeNull();
	});
});
