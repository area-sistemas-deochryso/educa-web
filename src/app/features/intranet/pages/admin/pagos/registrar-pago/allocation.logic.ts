// #region Imports
import type { RepartoAplicacion, RepartoPropuesto } from '@data/models';
import { formatSoles } from '@shared/utils';
import { toCentavos, totalCentavos } from './registrar-pago.logic';
// #endregion

/**
 * Lógica pura del reparto que «Registrar pago» pide solo (A1-P11): con qué entrada se pide, si el reparto en pantalla
 * vale para la entrada actual del formulario y qué se le dice al cajero cuando no. Sin Angular para poder probarla sola.
 */

// #region Entrada
/** Espera desde el último cambio antes de pedir el reparto: escribir «150» no dispara un pedido por tecla (T03). */
export const ALLOCATION_DEBOUNCE_MS = 600;

/** Lo que el servidor usa para calcular el reparto: el monto, la fecha del pago y los alumnos, en el orden en que se envían. */
export interface AllocationInput {
	amountCents: number;
	paymentDate: string;
	studentIds: readonly number[];
}

/** Entrada para pedir un reparto, o `null` si falta algo: un monto mayor que cero, la fecha y al menos un alumno. */
export function allocationInput(
	amount: number | null,
	paymentDate: string | null,
	studentIds: readonly number[],
): AllocationInput | null {
	const amountCents = toCentavos(amount ?? 0);
	if (!(amountCents > 0) || !paymentDate || studentIds.length === 0) return null;
	return { amountCents, paymentDate, studentIds };
}

/**
 * Clave de una entrada: misma clave, misma propuesta del servidor. Los alumnos van en el orden en que se envían (el del
 * grupo familiar), porque el servidor desempata el reparto por ese orden.
 */
export const allocationKey = (input: AllocationInput): string =>
	`${input.amountCents}|${input.paymentDate}|${input.studentIds.join(',')}`;

/**
 * Cómo se pide: `auto` (cambió un dato) espera a que se deje de escribir; `now` (salir del monto, «Usar este monto») no
 * espera; los dos omiten lo ya pedido o en pantalla. `forced` («Volver a proponer») pide siempre.
 */
export type AllocationTrigger = 'auto' | 'now' | 'forced';

/** Propuesta del servidor en pantalla, con la entrada para la que se calculó. */
export interface AppliedAllocation {
	input: AllocationInput;
	proposal: RepartoPropuesto;
}

/** Importe del reparto que edita el cajero. */
export type AllocationField = 'montoBase' | 'montoRecargo';

/** Cambio de un importe del reparto hecho a mano. */
export interface AllocationEdit {
	index: number;
	field: AllocationField;
	value: number;
}
// #endregion

// #region Estado del reparto
/**
 * El reparto en pantalla frente a la entrada actual. Solo `ready` deja registrar.
 * - `idle`: sin propuesta ni pedido (tras un resultado desconocido nada se pide solo, T06).
 * - `pending`: un pedido espera a que se deje de escribir o está en vuelo.
 * - `failed`: falló el pedido de esta misma entrada; se reintenta solo a mano (T03).
 * - `outdated`: se calculó para otra fecha u otros alumnos, o reparte a un alumno que ya no está marcado (T07).
 * - `empty`: los alumnos marcados no tienen cargos con saldo y el servidor no aplicó nada (T30).
 * - `mismatch`: no suma el monto. `exceedsDebt`: propuesta sin editar con sobrante, el monto supera lo que deben.
 */
export type AllocationStatus =
	| { kind: 'idle' }
	| { kind: 'pending' }
	| { kind: 'failed' }
	| { kind: 'outdated' }
	| { kind: 'empty' }
	| { kind: 'mismatch'; diffCents: number; exceedsDebt: boolean }
	| { kind: 'ready' };

export interface AllocationSnapshot {
	/** Lo que está en pantalla: la propuesta del servidor con lo que el cajero haya editado. */
	applications: readonly RepartoAplicacion[];
	/** Entrada para la que se calculó la propuesta en pantalla; `null` si no hay propuesta. */
	applied: AllocationInput | null;
	/** Sobrante de esa propuesta, en soles. */
	surplus: number;
	/** Entrada del último pedido que falló; `null` si no falló. */
	failed: AllocationInput | null;
	pending: boolean;
	edited: boolean;
	/** Entrada actual del formulario; `null` si está incompleta. */
	current: AllocationInput | null;
	/** Alumnos marcados ahora. */
	marked: ReadonlySet<number>;
}

const sameStudents = (a: AllocationInput, b: AllocationInput): boolean =>
	a.studentIds.length === b.studentIds.length && a.studentIds.every((id, i) => id === b.studentIds[i]);

/**
 * Si el reparto en pantalla vale para la entrada actual. Un cambio de monto se ve en la diferencia de importes, que el
 * cajero lee y corrige; uno de fecha (saldos y recargo se miden a la fecha del pago) o de alumnos no se vería en ningún
 * importe, así que bloquea hasta volver a proponer (T01, T07).
 */
export function allocationStatus(s: AllocationSnapshot): AllocationStatus {
	if (s.pending) return { kind: 'pending' };
	const { current, applied } = s;
	if (!current) return { kind: 'idle' };
	if (s.failed && allocationKey(s.failed) === allocationKey(current)) return { kind: 'failed' };
	if (!applied) return { kind: 'idle' };
	const unmarkedStudent = s.applications.some((a) => !s.marked.has(a.estudianteId));
	if (applied.paymentDate !== current.paymentDate || !sameStudents(applied, current) || unmarkedStudent) {
		return { kind: 'outdated' };
	}
	if (s.applications.length === 0) return { kind: 'empty' };
	const diffCents = current.amountCents - totalCentavos(s.applications);
	if (diffCents === 0) return { kind: 'ready' };
	return { kind: 'mismatch', diffCents, exceedsDebt: !s.edited && toCentavos(s.surplus) > 0 && diffCents > 0 };
}
// #endregion

// #region Textos
/** Fallo del pedido: es motivo de bloqueo y además se muestra como aviso junto al reparto. */
export const ALLOCATION_FAILED_MESSAGE = 'No se pudo calcular el reparto: pulsa «Volver a proponer».';
const ALLOCATION_OUTDATED = 'El reparto se calculó para otra fecha u otros alumnos: pulsa «Volver a proponer».';
const ALLOCATION_EMPTY = 'Los alumnos marcados no tienen cargos pendientes.';
const ALLOCATION_PENDING = 'Calculando el reparto…';

const soles = (cents: number): string => formatSoles(Math.abs(cents) / 100);

/** Con sobrante en una propuesta sin editar no «faltan» importes: el monto supera lo que deben los alumnos marcados. */
const exceedsDebtText = (diffCents: number): string =>
	`El monto supera en ${soles(diffCents)} lo que deben los alumnos marcados.`;

/** Por qué el reparto no deja registrar, para el pie de «Datos del pago». `null` = el reparto deja registrar. */
export function allocationBlockReason(status: AllocationStatus): string | null {
	switch (status.kind) {
		case 'idle':
			return 'Pulsa «Volver a proponer» para calcular el reparto.';
		case 'pending':
			return ALLOCATION_PENDING;
		case 'failed':
			return ALLOCATION_FAILED_MESSAGE;
		case 'outdated':
			return ALLOCATION_OUTDATED;
		case 'empty':
			return ALLOCATION_EMPTY;
		case 'mismatch':
			if (status.exceedsDebt) return exceedsDebtText(status.diffCents);
			return `El reparto no cuadra con el monto: ${status.diffCents > 0 ? 'faltan' : 'sobran'} ${soles(status.diffCents)}.`;
		case 'ready':
			return null;
	}
}

export interface AllocationLine {
	text: string;
	/** `ok` cuadra; `bad` no deja registrar; `info` mientras se calcula. */
	tone: 'ok' | 'bad' | 'info';
}

/**
 * Línea bajo la tabla del reparto. `null` sin entrada completa o con el pedido fallido (ese aviso ya se muestra aparte).
 * Mientras se recalcula no se muestra la diferencia con el reparto anterior: diría «Faltan» por algo que ya se pidió.
 */
export function allocationLine(status: AllocationStatus): AllocationLine | null {
	switch (status.kind) {
		case 'pending':
			return { text: ALLOCATION_PENDING, tone: 'info' };
		case 'outdated':
			return { text: ALLOCATION_OUTDATED, tone: 'bad' };
		case 'empty':
			return { text: ALLOCATION_EMPTY, tone: 'bad' };
		case 'ready':
			return { text: 'Reparto cuadrado con el monto.', tone: 'ok' };
		case 'mismatch':
			if (status.exceedsDebt) return { text: exceedsDebtText(status.diffCents), tone: 'bad' };
			return {
				text:
					status.diffCents > 0
						? `Faltan ${soles(status.diffCents)} para cuadrar con el monto.`
						: `Sobran ${soles(status.diffCents)} sobre el monto.`,
				tone: 'bad',
			};
		default:
			return null;
	}
}
// #endregion
