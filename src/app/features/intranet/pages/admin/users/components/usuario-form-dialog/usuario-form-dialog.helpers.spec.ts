import { describe, expect, it } from 'vitest';

import type { SalonListDto } from '@features/intranet/pages/admin/schedules/models/salon.interface';
import { computeSeccionesOptions } from './usuario-form-dialog.helpers';

const salon = (salonId: number, sede: string, anio: number): SalonListDto =>
	({ salonId, grado: 'INICIAL 4 AÑOS', seccion: 'A', sede, anio }) as SalonListDto;

describe('computeSeccionesOptions', () => {
	it('distingue la misma letra por sede y año, y el valor identifica al salón', () => {
		const salones = [salon(1, 'Sede Principal', 2026), salon(2, 'Sede Principal', 2027)];

		expect(computeSeccionesOptions(salones, 'INICIAL 4 AÑOS')).toEqual([
			{ label: 'A · Sede Principal · 2026', value: 1 },
			{ label: 'A · Sede Principal · 2027', value: 2 },
		]);
	});

	it('sin grado elegido no ofrece secciones', () => {
		expect(computeSeccionesOptions([salon(1, 'Sede Principal', 2026)], null)).toEqual([]);
	});
});
