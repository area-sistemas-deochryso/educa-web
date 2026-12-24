// #region Imports
import { capitalize } from '@core/helpers';
import type { CuentaCargo, EstadoCuenta } from '@data/models';
import { etiquetaConcepto, formatSoles, normalizarConcepto } from '@shared/utils';
import { toCentavos } from './registrar-pago.logic';
// #endregion

/**
 * Lógica pura de la cuenta del alumno que paga en «Registrar pago» (A1-P01). Sin Angular para poder probarla sola.
 * El resumen usa solo los totales del servidor y las etiquetas de los cargos vencidos: nunca lee el monto de un cargo
 * «sin dato», que sigue trayendo su `montoBase` aunque no sea deuda (INV-PG14).
 */

// #region Resumen de la cuenta
/** Hasta cuántas cuotas vencidas se nombran; con más, solo se cuentan. */
const MAX_OVERDUE_LABELS = 3;

export interface AccountSummary {
	/** Deuda vencida a hoy (`deudaVencida` del servidor, recargo incluido). Es lo que llena «Usar este monto». */
	overdueDebt: number;
	/** Línea del bloque: «Debe S/ 650.00 · 2 cuotas vencidas (Sept., Oct.)», «Sin deuda pendiente.», etc. */
	text: string;
	/** Cargos por confirmar (`cargosSinDato` del servidor): no se cobran aquí. Se muestran aparte, con su enlace. */
	pendingConfirmation: number;
	/** Algún año sin parámetros de cobranza: su deuda no se calcula, igual que avisa el estado de cuenta. */
	missingParameters: boolean;
}

const contar = (cantidad: number, singular: string, plural: string): string =>
	`${cantidad} ${cantidad === 1 ? singular : plural}`;

/** Etiqueta corta de un cargo vencido: el mes de la cuota abreviado o, sin cuota, el concepto. Nunca un importe. */
const etiquetaVencida = (cargo: Pick<CuentaCargo, 'concepto' | 'cuota'>): string =>
	cargo.cuota ? abbreviateMonth(cargo.cuota) : etiquetaConcepto(cargo.concepto);

function textoDeuda(cuenta: EstadoCuenta): string {
	const debe = `Debe ${formatSoles(cuenta.deudaVencida)}`;
	// Mismo criterio que el servidor: una cuota cuenta como vencida por su estado, no por su fecha.
	const vencidas = cuenta.cargos.filter((c) => c.estado === 'Vencida');
	if (vencidas.length === 0) return debe;
	const cuotas = contar(vencidas.length, 'cuota vencida', 'cuotas vencidas');
	const meses = vencidas.length <= MAX_OVERDUE_LABELS ? ` (${vencidas.map(etiquetaVencida).join(', ')})` : '';
	return `${debe} · ${cuotas}${meses}`;
}

/**
 * Resumen de lo que debe el alumno. Con deuda vencida: cuánto y qué cuotas; sin ella, el pendiente total (incluye
 * cuotas que aún no vencen); sin nada, «Sin deuda pendiente.». Los cargos «por confirmar» no entran en el texto: solo se
 * cuentan aparte (`pendingConfirmation`), con la misma cifra que el estado de cuenta (`cargosSinDato`).
 */
export function summarizeAccount(cuenta: EstadoCuenta): AccountSummary {
	const conDeuda = toCentavos(cuenta.deudaVencida) > 0;
	const conPendiente = toCentavos(cuenta.pendienteTotal) > 0;
	const partes: string[] = [];
	if (conDeuda) partes.push(textoDeuda(cuenta));
	else if (conPendiente) partes.push('Sin deuda vencida', `Pendiente total ${formatSoles(cuenta.pendienteTotal)}`);
	else partes.push('Sin deuda pendiente');
	const soloSinDeuda = !conDeuda && !conPendiente;
	return {
		pendingConfirmation: cuenta.cargosSinDato,
		overdueDebt: conDeuda ? cuenta.deudaVencida : 0,
		text: soloSinDeuda ? 'Sin deuda pendiente.' : partes.join(' · '),
		missingParameters: cuenta.cargos.some((c) => c.anioSinParametros),
	};
}
// #endregion

// #region Etiquetas
/** Los 12 meses sin tildes ni mayúsculas; «setiembre» conserva su propia abreviatura. */
const MONTH_ABBREVIATIONS: Readonly<Record<string, string>> = {
	enero: 'Ene.',
	febrero: 'Feb.',
	marzo: 'Mar.',
	abril: 'Abr.',
	mayo: 'May.',
	junio: 'Jun.',
	julio: 'Jul.',
	agosto: 'Ago.',
	septiembre: 'Sept.',
	setiembre: 'Set.',
	octubre: 'Oct.',
	noviembre: 'Nov.',
	diciembre: 'Dic.',
};

/**
 * «Septiembre» → «Sept.», «SETIEMBRE» → «Set.», sin importar tildes ni mayúsculas. La etiqueta de la cuota es texto
 * libre de «Configurar año»: si no es el nombre de un mes, queda tal cual.
 */
export function abbreviateMonth(label: string): string {
	return MONTH_ABBREVIATIONS[normalizarConcepto(label).toLowerCase()] ?? label;
}

/**
 * Nombre de pila desde «Apellidos, Nombres» (así llegan los nombres en pagos): la primera palabra tras la coma, en
 * tipo título («PÉREZ GÓMEZ, VALERIA ANDREA» → «Valeria»). Sin coma, la primera palabra; vacío, `''`.
 */
export function firstName(fullName: string): string {
	const coma = fullName.indexOf(',');
	const nombres = coma >= 0 ? fullName.slice(coma + 1) : fullName;
	const primera = nombres.trim().split(/\s+/)[0] ?? '';
	return capitalize(primera.toLocaleLowerCase('es-PE'));
}
// #endregion
