import { describe, expect, it } from 'vitest';

import type { RepartoAplicacion } from '@data/models';
import {
	ALLOCATION_DEBOUNCE_MS,
	type AllocationInput,
	type AllocationSnapshot,
	allocationBlockReason,
	allocationInput,
	allocationKey,
	allocationLine,
	allocationStatus,
} from './allocation.logic';

const aplicacion = (cargoId: number, estudianteId: number, montoBase: number, montoRecargo = 0): RepartoAplicacion => ({
	cargoId,
	estudianteId,
	estudiante: estudianteId === 280 ? 'Pérez, Ana' : 'Pérez, Luis',
	concepto: 'Pensión',
	cuota: 'Septiembre',
	vencimiento: '2026-09-30T00:00:00',
	montoBase,
	montoRecargo,
});

const entrada = (amountCents: number, paymentDate = '2026-11-27', studentIds: number[] = [280, 281]): AllocationInput => ({
	amountCents,
	paymentDate,
	studentIds,
});

/** Propuesta de 150 aplicada para el 27/11 a Ana y Luis, sin editar, y el formulario con esa misma entrada. */
function snapshot(over: Partial<AllocationSnapshot> = {}): AllocationSnapshot {
	return {
		applications: [aplicacion(1, 280, 100), aplicacion(2, 281, 45, 5)],
		applied: entrada(15000),
		surplus: 0,
		failed: null,
		pending: false,
		edited: false,
		current: entrada(15000),
		marked: new Set([280, 281]),
		...over,
	};
}

describe('allocation.logic — entrada del pedido', () => {
	it('espera 600 ms desde el último cambio (T03)', () => {
		expect(ALLOCATION_DEBOUNCE_MS).toBe(600);
	});

	it('arma la entrada en centavos con la fecha y los alumnos en el orden dado', () => {
		expect(allocationInput(150.5, '2026-11-27', [281, 280])).toEqual({
			amountCents: 15050,
			paymentDate: '2026-11-27',
			studentIds: [281, 280],
		});
	});

	it('sin monto mayor que cero, sin fecha o sin alumnos no hay entrada', () => {
		expect(allocationInput(null, '2026-11-27', [280])).toBeNull();
		expect(allocationInput(0, '2026-11-27', [280])).toBeNull();
		expect(allocationInput(0.004, '2026-11-27', [280])).toBeNull();
		expect(allocationInput(-10, '2026-11-27', [280])).toBeNull();
		expect(allocationInput(Number.NaN, '2026-11-27', [280])).toBeNull();
		expect(allocationInput(100, null, [280])).toBeNull();
		expect(allocationInput(100, '', [280])).toBeNull();
		expect(allocationInput(100, '2026-11-27', [])).toBeNull();
	});

	it('la clave cambia con el monto al centavo, la fecha o el orden de los alumnos, y no con un decimal de más', () => {
		const base = allocationKey(entrada(15000));
		expect(base).toBe('15000|2026-11-27|280,281');
		expect(allocationKey(entrada(15001))).not.toBe(base);
		expect(allocationKey(entrada(15000, '2026-11-26'))).not.toBe(base);
		expect(allocationKey(entrada(15000, '2026-11-27', [281, 280]))).not.toBe(base);
		const conDecimalDeMas = allocationInput(150.004, '2026-11-27', [280, 281]);
		expect(conDecimalDeMas && allocationKey(conDecimalDeMas)).toBe(base);
	});
});

describe('allocation.logic — estado del reparto en pantalla', () => {
	it('con la misma entrada y los importes sumando el monto, deja registrar', () => {
		expect(allocationStatus(snapshot())).toEqual({ kind: 'ready' });
	});

	it('un pedido en curso manda sobre todo lo demás, aunque el reparto anterior cuadre', () => {
		expect(allocationStatus(snapshot({ pending: true }))).toEqual({ kind: 'pending' });
		expect(allocationStatus(snapshot({ pending: true, failed: entrada(15000) }))).toEqual({ kind: 'pending' });
	});

	it('sin entrada completa no hay nada que validar', () => {
		expect(allocationStatus(snapshot({ current: null }))).toEqual({ kind: 'idle' });
	});

	it('sin propuesta y sin pedido queda a la espera de «Volver a proponer»', () => {
		expect(allocationStatus(snapshot({ applied: null, applications: [] }))).toEqual({ kind: 'idle' });
	});

	it('el fallo solo cuenta para la entrada que falló', () => {
		expect(allocationStatus(snapshot({ failed: entrada(15000) }))).toEqual({ kind: 'failed' });
		expect(allocationStatus(snapshot({ failed: entrada(20000) }))).toEqual({ kind: 'ready' });
	});

	it('calculado para otra fecha: bloquea aunque los importes sigan sumando el monto (T07)', () => {
		const status = allocationStatus(snapshot({ current: entrada(15000, '2026-11-26') }));
		expect(status).toEqual({ kind: 'outdated' });
	});

	it('calculado para otros alumnos: bloquea aunque los importes sigan sumando el monto', () => {
		expect(allocationStatus(snapshot({ current: entrada(15000, '2026-11-27', [280]) }))).toEqual({ kind: 'outdated' });
		expect(allocationStatus(snapshot({ current: entrada(15000, '2026-11-27', [281, 280]) }))).toEqual({ kind: 'outdated' });
	});

	it('bloquea si reparte a un alumno que ya no está marcado', () => {
		expect(allocationStatus(snapshot({ marked: new Set([280]) }))).toEqual({ kind: 'outdated' });
	});

	it('si solo cambió el monto, decide la diferencia de importes: faltan o sobran', () => {
		expect(allocationStatus(snapshot({ current: entrada(20000) }))).toEqual({
			kind: 'mismatch',
			diffCents: 5000,
			exceedsDebt: false,
		});
		expect(allocationStatus(snapshot({ current: entrada(12000) }))).toEqual({
			kind: 'mismatch',
			diffCents: -3000,
			exceedsDebt: false,
		});
	});

	it('un reparto editado que vuelve a sumar el monto nuevo deja registrar', () => {
		const editado = snapshot({ applications: [aplicacion(1, 280, 150), aplicacion(2, 281, 45, 5)], edited: true });
		expect(allocationStatus({ ...editado, current: entrada(20000) })).toEqual({ kind: 'ready' });
	});

	it('con sobrante en una propuesta sin editar, el monto supera lo que deben; editada, ya no se sabe', () => {
		const conSobrante = snapshot({ applied: entrada(20000), current: entrada(20000), surplus: 50 });
		expect(allocationStatus(conSobrante)).toEqual({ kind: 'mismatch', diffCents: 5000, exceedsDebt: true });
		expect(allocationStatus({ ...conSobrante, edited: true })).toEqual({
			kind: 'mismatch',
			diffCents: 5000,
			exceedsDebt: false,
		});
	});

	it('una propuesta sin cargos para aplicar no deja registrar (T30)', () => {
		const vacia = snapshot({ applications: [], surplus: 150 });
		expect(allocationStatus(vacia)).toEqual({ kind: 'empty' });
	});
});

describe('allocation.logic — textos', () => {
	it('motivo de bloqueo por cada estado', () => {
		expect(allocationBlockReason({ kind: 'idle' })).toBe('Pulsa «Volver a proponer» para calcular el reparto.');
		expect(allocationBlockReason({ kind: 'pending' })).toBe('Calculando el reparto…');
		expect(allocationBlockReason({ kind: 'failed' })).toBe('No se pudo calcular el reparto: pulsa «Volver a proponer».');
		expect(allocationBlockReason({ kind: 'outdated' })).toBe(
			'El reparto se calculó para otra fecha u otros alumnos: pulsa «Volver a proponer».',
		);
		expect(allocationBlockReason({ kind: 'empty' })).toBe('Los alumnos marcados no tienen cargos pendientes.');
		expect(allocationBlockReason({ kind: 'mismatch', diffCents: 5000, exceedsDebt: false })).toBe(
			'El reparto no cuadra con el monto: faltan S/ 50.00.',
		);
		expect(allocationBlockReason({ kind: 'mismatch', diffCents: -125050, exceedsDebt: false })).toBe(
			'El reparto no cuadra con el monto: sobran S/ 1,250.50.',
		);
		expect(allocationBlockReason({ kind: 'mismatch', diffCents: 5000, exceedsDebt: true })).toBe(
			'El monto supera en S/ 50.00 lo que deben los alumnos marcados.',
		);
		expect(allocationBlockReason({ kind: 'ready' })).toBeNull();
	});

	it('línea bajo la tabla: conserva los textos de la diferencia y no dice «Faltan» si el monto supera la deuda', () => {
		expect(allocationLine({ kind: 'ready' })).toEqual({ text: 'Reparto cuadrado con el monto.', tone: 'ok' });
		expect(allocationLine({ kind: 'mismatch', diffCents: 5000, exceedsDebt: false })).toEqual({
			text: 'Faltan S/ 50.00 para cuadrar con el monto.',
			tone: 'bad',
		});
		expect(allocationLine({ kind: 'mismatch', diffCents: -3000, exceedsDebt: false })).toEqual({
			text: 'Sobran S/ 30.00 sobre el monto.',
			tone: 'bad',
		});
		expect(allocationLine({ kind: 'mismatch', diffCents: 5000, exceedsDebt: true })).toEqual({
			text: 'El monto supera en S/ 50.00 lo que deben los alumnos marcados.',
			tone: 'bad',
		});
	});

	it('línea bajo la tabla mientras se calcula, desactualizada o sin cargos; nada sin entrada o tras un fallo', () => {
		expect(allocationLine({ kind: 'pending' })).toEqual({ text: 'Calculando el reparto…', tone: 'info' });
		expect(allocationLine({ kind: 'outdated' })?.text).toBe(
			'El reparto se calculó para otra fecha u otros alumnos: pulsa «Volver a proponer».',
		);
		expect(allocationLine({ kind: 'empty' })).toEqual({
			text: 'Los alumnos marcados no tienen cargos pendientes.',
			tone: 'bad',
		});
		expect(allocationLine({ kind: 'idle' })).toBeNull();
		expect(allocationLine({ kind: 'failed' })).toBeNull();
	});
});
