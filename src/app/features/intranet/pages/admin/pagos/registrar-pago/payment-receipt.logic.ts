// #region Imports
import type { EstadoCuenta, PagoMedio, RegistrarPagoPayload, RepartoAplicacion } from '@data/models';
import { etiquetaConcepto, formatSoles } from '@shared/utils';
import { toCentavos } from './registrar-pago.logic';
import { firstName } from './student-account.logic';
// #endregion

/**
 * Lógica pura de la pantalla de éxito de «Registrar pago» (A1-P03). Sin Angular para poder probarla sola.
 * El recibo sale de lo que se envió (una instantánea tomada al enviar), nunca del formulario: mientras se guarda, el
 * formulario podría cambiar (T10). Lo que quedó por pagar sale de las cuentas releídas tras el pago.
 */

// #region Medios de pago
/** Opciones del campo «Medio», en este orden. El recibo muestra la misma etiqueta. */
export const PAYMENT_METHODS: readonly { label: string; value: PagoMedio }[] = [
	{ label: 'Efectivo', value: 'EFECTIVO' },
	{ label: 'Transferencia', value: 'TRANSFERENCIA' },
	{ label: 'Depósito', value: 'DEPOSITO' },
	{ label: 'Yape', value: 'YAPE' },
	{ label: 'Plin', value: 'PLIN' },
	{ label: 'Otro', value: 'OTRO' },
];

export function paymentMethodLabel(medio: PagoMedio): string {
	return PAYMENT_METHODS.find((m) => m.value === medio)?.label ?? medio;
}
// #endregion

// #region Instantánea del envío
/** Un cargo que recibió parte de este pago, con lo que el recibo muestra de él. */
export interface ReceiptCharge {
	cargoId: number;
	studentId: number;
	/** «Apellidos, Nombres», como llega en el reparto. */
	studentName: string;
	/** «Pensión Septiembre»: concepto y cuota, sin importes. */
	label: string;
}

/** Lo que se envió en `POST /api/pagos`, con las etiquetas del recibo. Se toma al enviar y no se recalcula (T10). */
export interface ReceiptSnapshot {
	payload: RegistrarPagoPayload;
	methodLabel: string;
	payer: { id: number; nombre: string };
	/** En el orden del reparto. Solo los cargos que recibieron algo: uno editado a 0 no se pagó con este pago. */
	charges: readonly ReceiptCharge[];
}

/** El recibo de un pago registrado: la instantánea del envío con el id que devolvió el servidor. */
export interface PaymentReceipt extends ReceiptSnapshot {
	paymentId: number;
}

const chargeLabel = (aplicacion: Pick<RepartoAplicacion, 'concepto' | 'cuota'>): string =>
	aplicacion.cuota ? `${etiquetaConcepto(aplicacion.concepto)} ${aplicacion.cuota}` : etiquetaConcepto(aplicacion.concepto);

/** Instantánea al enviar: el payload tal cual y, del reparto enviado, alumno, concepto y cuota de cada cargo. */
export function receiptSnapshot(
	payload: RegistrarPagoPayload,
	aplicaciones: readonly RepartoAplicacion[],
	payer: { id: number; nombre: string },
): ReceiptSnapshot {
	const received = new Set(
		payload.aplicaciones
			.filter((a) => toCentavos(a.montoBase) + toCentavos(a.montoRecargo) > 0)
			.map((a) => a.cargoId),
	);
	return {
		payload,
		methodLabel: paymentMethodLabel(payload.medio),
		payer: { id: payer.id, nombre: payer.nombre },
		charges: aplicaciones
			.filter((a) => received.has(a.cargoId))
			.map((a) => ({ cargoId: a.cargoId, studentId: a.estudianteId, studentName: a.estudiante, label: chargeLabel(a) })),
	};
}
// #endregion

// #region Líneas del recibo
/** Cuentas releídas tras el pago, por alumno. Ausente = todavía se lee; `null` = no se pudo leer. */
export type ReceiptAccounts = ReadonlyMap<number, EstadoCuenta | null>;

export const RECEIPT_REFRESHING = 'Actualizando el estado de cuenta…';

/** «S/ 100.00 · Efectivo · Comprobante S/N»: lo que se envió, no lo que hoy diga el formulario. */
export function receiptAmountLine(receipt: ReceiptSnapshot): string {
	return `${formatSoles(receipt.payload.monto)} · ${receipt.methodLabel} · Comprobante ${receipt.payload.comprobante}`;
}

/**
 * El cargo quedó con saldo: en la cuenta releída tras el pago no está `Pagado`. Sin esa cuenta (aún se lee o falló), o
 * sin el cargo en ella, no se sabe y no se marca. No se compara con el saldo de antes del pago: ese saldo se mide a hoy
 * y el pago a su fecha, así que un pago con fecha anterior al recargo parecería parcial.
 */
function isPartial(charge: ReceiptCharge, accounts: ReceiptAccounts): boolean {
	const cargo = accounts.get(charge.studentId)?.cargos.find((c) => c.cargoId === charge.cargoId);
	return cargo !== undefined && cargo.estado !== 'Pagado';
}

/**
 * Nombre de pila de cada alumno cubierto; el nombre completo si no lo tiene o si otro alumno cubierto comparte el mismo
 * (dos «Ana» no se distinguirían). `firstName` ya los deja en tipo título, así que se comparan tal cual.
 */
function groupNames(charges: readonly ReceiptCharge[]): Map<number, string> {
	const full = new Map(charges.map((c): [number, string] => [c.studentId, c.studentName]));
	const first = [...full].map(([id, name]): [number, string] => [id, firstName(name)]);
	const shared = (name: string) => first.filter(([, other]) => other === name).length > 1;
	return new Map(first.map(([id, name]): [number, string] => [id, name && !shared(name) ? name : (full.get(id) ?? '')]));
}

/** El nombre de pila que la línea de deuda pone al pagador; vacío si esa línea no está o va sin nombre. */
function debtLineName(receipt: ReceiptSnapshot, accounts: ReceiptAccounts): string {
	const account = accounts.get(receipt.payer.id);
	return account ? firstName(account.estudiante) || firstName(receipt.payer.nombre) : '';
}

/**
 * «Cubrió: Pensión Septiembre (parcial).» Si cubrió a algún alumno además del que paga (o solo a otro), cada grupo de
 * cargos lleva antes el nombre de pila de su alumno: «Cubrió: Valeria: Pensión Septiembre (parcial); Luis: Pensión
 * Octubre.». Si solo cubrió al que paga y la línea de deuda no lo nombra (la cuenta aún se relee o no se pudo leer),
 * lo nombra esta: «Cubrió a Valeria: Pensión Septiembre.». `null` si no cubrió ningún cargo.
 */
export function receiptCoveredLine(receipt: ReceiptSnapshot, accounts: ReceiptAccounts): string | null {
	if (receipt.charges.length === 0) return null;
	const describe = (charge: ReceiptCharge) => (isPartial(charge, accounts) ? `${charge.label} (parcial)` : charge.label);
	const students = [...new Set(receipt.charges.map((c) => c.studentId))];
	if (students.length === 1 && students[0] === receipt.payer.id) {
		const charges = receipt.charges.map(describe).join(', ');
		if (debtLineName(receipt, accounts)) return `Cubrió: ${charges}.`;
		const name = firstName(receipt.charges[0].studentName) || firstName(receipt.payer.nombre);
		return name ? `Cubrió a ${name}: ${charges}.` : `Cubrió: ${charges}.`;
	}
	const names = groupNames(receipt.charges);
	const groups = students.map((id) => {
		const charges = receipt.charges.filter((c) => c.studentId === id).map(describe).join(', ');
		const name = names.get(id);
		return name ? `${name}: ${charges}` : charges;
	});
	return `Cubrió: ${groups.join('; ')}.`;
}

/**
 * Lo que debe el pagador tras el pago: «Deuda vencida de Valeria: S/ 550.00» o «Valeria no tiene deuda vencida.».
 * Es `deudaVencida`, la cifra que el estado de cuenta rotula igual; no un «saldo»: el pendiente total incluye cuotas que
 * aún no vencen y no coincidiría con ninguna cifra de ese estado (INV-EX01). Mientras se relee la cuenta,
 * `RECEIPT_REFRESHING`; si no se pudo leer, `null`: nunca las cifras de antes del pago (T14).
 * El nombre sale de la cuenta («Apellidos, Nombres», del servidor) o, si no lo trae, del nombre con que se eligió al
 * alumno; sin ninguno, la línea va sin nombre (T27).
 */
export function receiptDebtLine(receipt: ReceiptSnapshot, accounts: ReceiptAccounts): string | null {
	if (!accounts.has(receipt.payer.id)) return RECEIPT_REFRESHING;
	const account = accounts.get(receipt.payer.id);
	if (!account) return null;
	const name = firstName(account.estudiante) || firstName(receipt.payer.nombre);
	const debt = toCentavos(account.deudaVencida) > 0 ? formatSoles(account.deudaVencida) : null;
	if (!name) return debt ? `Deuda vencida: ${debt}` : 'Sin deuda vencida.';
	return debt ? `Deuda vencida de ${name}: ${debt}` : `${name} no tiene deuda vencida.`;
}
// #endregion
