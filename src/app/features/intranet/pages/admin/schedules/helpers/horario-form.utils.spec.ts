import { describe, expect, it } from 'vitest';

import { addMinutes, durationMinutes, suggestNextSlot, type HorarioSlotRef } from './horario-form.utils';

const slot = (overrides: Partial<HorarioSlotRef>): HorarioSlotRef => ({
	salonId: 37,
	diaSemana: 1,
	horaFin: '08:00',
	estado: true,
	...overrides,
});

describe('horas del formulario (brief 1006, C6)', () => {
	it('addMinutes cruza la hora y rellena con ceros', () => {
		expect(addMinutes('07:00', 45)).toBe('07:45');
		expect(addMinutes('11:40', 45)).toBe('12:25');
		expect(addMinutes('09:05', 90)).toBe('10:35');
	});

	it('durationMinutes devuelve null para rangos vacíos o invertidos', () => {
		expect(durationMinutes('08:00', '09:30')).toBe(90);
		expect(durationMinutes('09:00', '09:00')).toBeNull();
		expect(durationMinutes('10:00', '09:00')).toBeNull();
		expect(durationMinutes('', '09:00')).toBeNull();
	});
});

describe('suggestNextSlot (brief 1006, C6)', () => {
	it('empieza donde termina el último bloque activo del salón ese día', () => {
		const horarios = [slot({ horaFin: '08:00' }), slot({ horaFin: '09:30' }), slot({ horaFin: '08:45' })];
		expect(suggestNextSlot(horarios, 37, 1, 45)).toEqual({ horaInicio: '09:30', horaFin: '10:15' });
	});

	it('ignora bloques archivados, de otro salón o de otro día', () => {
		const horarios = [
			slot({ horaFin: '12:00', estado: false }),
			slot({ horaFin: '13:00', salonId: 38 }),
			slot({ horaFin: '14:00', diaSemana: 2 }),
			slot({ horaFin: '08:00' }),
		];
		expect(suggestNextSlot(horarios, 37, 1, 60)).toEqual({ horaInicio: '08:00', horaFin: '09:00' });
	});

	it('sin bloques ese día arranca a la primera hora visible', () => {
		expect(suggestNextSlot([], 37, 3, 45)).toEqual({ horaInicio: '07:00', horaFin: '07:45' });
	});

	it('no propone nada sin salón o sin día', () => {
		expect(suggestNextSlot([slot({})], null, 1, 60)).toBeNull();
		expect(suggestNextSlot([slot({})], 37, null, 60)).toBeNull();
	});

	it('no propone un bloque que pasaría de las 17:00', () => {
		expect(suggestNextSlot([slot({ horaFin: '16:30' })], 37, 1, 45)).toBeNull();
		expect(suggestNextSlot([slot({ horaFin: '16:15' })], 37, 1, 45)).toEqual({ horaInicio: '16:15', horaFin: '17:00' });
	});
});
