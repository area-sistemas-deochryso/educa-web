import { describe, expect, it } from 'vitest';

import type { SinDatoCargo } from '@data/models';
import { resumirDetalle } from './sin-dato.logic';

function cargo(id: number, concepto: string, cuota: string | null, vencimiento: string | null, montoBase: number): SinDatoCargo {
	return { cargoId: id, concepto, cuota, vencimiento, montoBase };
}

describe('resumirDetalle', () => {
	it('agrupa por concepto con el conteo, el rango de cuotas y la suma de la base', () => {
		const resumen = resumirDetalle([
			cargo(1, 'Pension', 'Marzo', '2026-03-31', 320),
			cargo(2, 'Pension', 'Abril', '2026-04-30', 320),
			cargo(3, 'Pension', 'Mayo', '2026-05-29', 320),
			cargo(4, 'Matricula', null, null, 320),
			cargo(5, 'Inscripcion', null, null, 150),
		]);

		expect(resumen.conceptos).toEqual([
			{ concepto: 'Pension', cantidad: 3, descripcion: '3 cuotas (Marzo–Mayo)', montoBase: 960 },
			{ concepto: 'Matricula', cantidad: 1, descripcion: '', montoBase: 320 },
			{ concepto: 'Inscripcion', cantidad: 1, descripcion: '', montoBase: 150 },
		]);
		expect(resumen.totalBase).toBe(1430);
	});

	it('el total base es exactamente la suma de las líneas del detalle (ningún importe nuevo)', () => {
		const detalle = [cargo(1, 'Pension', 'Marzo', '2026-03-31', 280.1), cargo(2, 'Pension', 'Abril', '2026-04-30', 280.2), cargo(3, 'Matricula', null, null, 0.3)];
		const sumaLineas = Math.round(detalle.reduce((s, c) => s + c.montoBase, 0) * 100) / 100;

		expect(resumirDetalle(detalle).totalBase).toBe(sumaLineas);
	});

	it('ordena el rango por vencimiento aunque los cargos lleguen desordenados', () => {
		const resumen = resumirDetalle([
			cargo(2, 'Pension', 'Mayo', '2026-05-29', 100),
			cargo(1, 'Pension', 'Marzo', '2026-03-31', 100),
		]);

		expect(resumen.conceptos[0].descripcion).toBe('2 cuotas (Marzo–Mayo)');
	});

	it('con un solo cargo con cuota muestra solo la cuota', () => {
		expect(resumirDetalle([cargo(1, 'Pension', 'Mayo', '2026-05-29', 280)]).conceptos[0].descripcion).toBe('Mayo');
	});

	it('si algún cargo no trae cuota no inventa un rango: solo cuenta', () => {
		const resumen = resumirDetalle([cargo(1, 'Pension', 'Marzo', '2026-03-31', 100), cargo(2, 'Pension', null, null, 100)]);

		expect(resumen.conceptos[0].descripcion).toBe('2 cargos');
	});

	it('sin vencimiento en algún cargo respeta el orden recibido', () => {
		const resumen = resumirDetalle([cargo(1, 'Pension', 'Mayo', null, 100), cargo(2, 'Pension', 'Marzo', '2026-03-31', 100)]);

		expect(resumen.conceptos[0].descripcion).toBe('2 cuotas (Mayo–Marzo)');
	});

	it('un detalle vacío da cero', () => {
		expect(resumirDetalle([])).toEqual({ conceptos: [], totalBase: 0 });
	});
});
