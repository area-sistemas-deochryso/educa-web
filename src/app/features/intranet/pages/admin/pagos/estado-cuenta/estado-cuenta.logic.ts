// #region Imports
import type { CargoEstado, CuentaCargo, CuentaPago, EstadoCuenta, PagosCategoria } from '@data/models';
import type { EduTagSeverity } from '@edu-ui';
import { etiquetaConcepto } from '@shared/utils';
import { precargarCobro } from '../registrar-pago/registrar-pago.logic';
import { formatFechaConDia, formatSoles } from '../utils/pagos-format.util';
// #endregion

/**
 * Lógica pura del estado de cuenta: etiquetas, celdas y orden en cliente.
 * Sin Angular para poder probarla sola.
 */

// #region Etiquetas
export interface EtiquetaView {
	label: string;
	severity: EduTagSeverity;
}

export const CATEGORIAS: Record<PagosCategoria, EtiquetaView> = {
	AlDia: { label: 'Al día', severity: 'success' },
	PagoParcial: { label: 'Pago parcial', severity: 'warn' },
	ConDeuda: { label: 'Con deuda', severity: 'danger' },
};

export const ESTADOS_CARGO: Record<CargoEstado, string> = {
	Pagado: 'Pagado',
	Vencida: 'Vencida',
	EnPlazo: 'En plazo',
	Pendiente: 'Pendiente',
	SinDato: 'Por confirmar',
};

/** Color del estado de un cargo: el semáforo (verde/rojo/amarillo) para lo que se escanea buscando problemas. */
const SEVERIDAD_CARGO: Record<CargoEstado, EduTagSeverity> = {
	Pagado: 'success',
	Vencida: 'danger',
	EnPlazo: 'secondary',
	Pendiente: 'warn',
	SinDato: 'info',
};

export const etiquetaCargo = (cargo: Pick<CuentaCargo, 'estado'>): EtiquetaView => ({
	label: ESTADOS_CARGO[cargo.estado],
	severity: SEVERIDAD_CARGO[cargo.estado],
});

/**
 * Un alumno sin ningún cargo no «está al día»: no se sabe nada de su cuenta (A2-P05). El servidor lo manda como
 * `AlDia`; aquí se muestra aparte y en gris para no afirmar algo que no consta.
 */
export const SIN_CARGOS: EtiquetaView = { label: 'Sin cargos', severity: 'secondary' };

export const categoriaDe = (cuenta: Pick<EstadoCuenta, 'categoria' | 'cargos'>): EtiquetaView =>
	cuenta.cargos.length === 0 ? SIN_CARGOS : CATEGORIAS[cuenta.categoria];

/** La cuenta no tiene nada que mostrar: una sola caja vacía en vez de tres apiladas. */
export const cuentaVacia = (cuenta: Pick<EstadoCuenta, 'cargos' | 'pagos' | 'ajustes'>): boolean =>
	cuenta.cargos.length === 0 && cuenta.pagos.length === 0 && cuenta.ajustes.length === 0;

/** Pagos y ajustes: vigente en verde, anulado en gris. */
export const etiquetaVigencia = (r: { vigente: boolean }): EtiquetaView => ({
	label: r.vigente ? 'Vigente' : 'Anulado',
	severity: r.vigente ? 'success' : 'secondary',
});
// #endregion

// #region Celdas
const SIN_VALOR = '—';

/** Un cargo «sin dato» nunca muestra saldo ni recargo (INV-PG14): se muestra «—», no «S/ 0.00». */
export const esSinDato = (cargo: Pick<CuentaCargo, 'estado'>): boolean => cargo.estado === 'SinDato';

export function saldoDe(cargo: CuentaCargo): string {
	return esSinDato(cargo) ? SIN_VALOR : formatSoles(cargo.saldo);
}

export function recargoDe(cargo: CuentaCargo): string {
	return esSinDato(cargo) ? SIN_VALOR : formatSoles(cargo.recargo);
}

export function fechaOVacio(iso: string | null): string {
	return iso ? formatFechaConDia(iso) : SIN_VALOR;
}

/** `HH:mm:ss` del servidor a `HH:mm`. */
export function horaCorta(hora: string | null): string {
	return hora ? hora.slice(0, 5) : '';
}

export function fechaPagoDe(pago: CuentaPago): string {
	const hora = horaCorta(pago.horaPago);
	return hora ? `${formatFechaConDia(pago.fechaPago)} ${hora}` : formatFechaConDia(pago.fechaPago);
}

/** Cuánto de un pago de familia es de este alumno; si es todo, no hace falta aclararlo. */
export function montoPagoDe(pago: CuentaPago): string {
	const total = formatSoles(pago.monto);
	return pago.montoAplicadoAlumno === pago.monto ? total : `${total} (de este alumno: ${formatSoles(pago.montoAplicadoAlumno)})`;
}

/** Para un registro anulado: «Anulado por <usuario> el <fecha>: <motivo>». */
export function detalleAnulacion(r: {
	vigente: boolean;
	motivoAnulacion: string | null;
	usuarioAnulacion: string | null;
	fechaAnulacion: string | null;
}): string {
	if (r.vigente) return '';
	const quien = r.usuarioAnulacion ? ` por ${r.usuarioAnulacion}` : '';
	const cuando = r.fechaAnulacion ? ` el ${formatFechaConDia(r.fechaAnulacion)}` : '';
	const motivo = r.motivoAnulacion ? `: ${r.motivoAnulacion}` : '';
	return `Anulado${quien}${cuando}${motivo}`;
}

/** «Pensión · Marzo» (o solo «Pensión» si el cargo no tiene cuota). */
export const conceptoDe = (c: Pick<CuentaCargo, 'concepto' | 'cuota'>): string => (c.cuota ? `${etiquetaConcepto(c.concepto)} · ${c.cuota}` : etiquetaConcepto(c.concepto));

const aCentavos = (soles: number): number => Math.round(soles * 100);

/**
 * Qué cubrió un pago, en líneas legibles: primero los cargos **de este alumno** (nombrados desde su propia cuenta,
 * con el recargo aparte) y, si el pago fue de familia, cuánto del total fue a otro alumno.
 *
 * El servidor solo manda las aplicaciones a cargos de este alumno (`EstadoCuentaService`), así que los cargos de los
 * hermanos no se pueden nombrar desde aquí: se cuantifican como «el resto».
 */
export function coberturaDePago(
	pago: Pick<CuentaPago, 'monto' | 'montoAplicadoAlumno' | 'aplicaciones'>,
	cargos: readonly Pick<CuentaCargo, 'cargoId' | 'concepto' | 'cuota'>[],
): string[] {
	const lineas: string[] = [];

	if (pago.aplicaciones.length > 0) {
		const partes = pago.aplicaciones.map((a) => {
			const cargo = cargos.find((c) => c.cargoId === a.cargoId);
			const nombre = cargo ? conceptoDe(cargo) : `Cargo ${a.cargoId}`;
			const recargo = aCentavos(a.montoRecargo) > 0 ? ` + ${formatSoles(a.montoRecargo)} de recargo` : '';
			return `${nombre} ${formatSoles(a.montoBase)}${recargo}`;
		});
		lineas.push(`Cubrió: ${partes.join('; ')}.`);
	}

	const resto = aCentavos(pago.monto) - aCentavos(pago.montoAplicadoAlumno);
	if (resto > 0) lineas.push(`El resto (${formatSoles(resto / 100)}) cubrió a otro alumno.`);

	return lineas;
}

/** Texto bajo la fila de un pago: qué cubrió y, si está anulado, quién y por qué. Vacío = nada que aclarar. */
export function detalleDePago(
	pago: CuentaPago,
	cargos: readonly Pick<CuentaCargo, 'cargoId' | 'concepto' | 'cuota'>[],
): string {
	return [...coberturaDePago(pago, cargos), detalleAnulacion(pago)].filter(Boolean).join(' ');
}
// #endregion

// #region Cargos: urgencia y «sin dato»
/** Qué se ve primero en la tabla de cargos: lo que hay que cobrar, luego lo que viene, al final lo ya pagado. */
const URGENCIA_CARGO: Record<CargoEstado, number> = { Vencida: 0, Pendiente: 1, EnPlazo: 2, Pagado: 3, SinDato: 4 };

/** Cargos ordenados por urgencia (A2-P03). Estable: dentro de un mismo estado respeta el orden del servidor. */
export function ordenarCargosPorUrgencia(cargos: readonly CuentaCargo[]): CuentaCargo[] {
	return cargos
		.map((cargo, indice) => ({ cargo, indice }))
		.sort((a, b) => URGENCIA_CARGO[a.cargo.estado] - URGENCIA_CARGO[b.cargo.estado] || a.indice - b.indice)
		.map((x) => x.cargo);
}

/**
 * Separa los cargos «sin dato» (no cuentan como deuda ni admiten pagos, INV-PG17) de los demás. Los confirmados
 * salen ordenados por urgencia; los «sin dato» quedan en su orden, para una sola fila plegable.
 */
export function separarSinDato(cargos: readonly CuentaCargo[]): { confirmados: CuentaCargo[]; sinDato: CuentaCargo[] } {
	return {
		confirmados: ordenarCargosPorUrgencia(cargos.filter((c) => !esSinDato(c))),
		sinDato: cargos.filter(esSinDato),
	};
}

/** «8 cargos por confirmar» / «1 cargo por confirmar». */
export const textoSinDato = (cantidad: number): string => `${cantidad} ${cantidad === 1 ? 'cargo por confirmar' : 'cargos por confirmar'}`;
// #endregion

// #region «Cobrar matrícula» (A2-P04)
export type MatriculaCobro = 'cobrable' | 'sinConfirmar' | 'ninguna';

/**
 * Qué se le ofrece al cajero con la matrícula: cobrarla, ir a confirmarla en «Cargos por confirmar», o nada. Usa la misma regla que
 * «Registrar pago» (`precargarCobro`) para que el botón no lleve a un aviso de «no se puede cobrar».
 */
export function matriculaCobro(cargos: readonly CuentaCargo[]): MatriculaCobro {
	const precarga = precargarCobro(cargos, ['MATRICULA']);
	if (precarga.cobrables.length > 0) return 'cobrable';
	return precarga.sinConfirmar.length > 0 ? 'sinConfirmar' : 'ninguna';
}
// #endregion

// #region Error de carga (A2-P06)
/** Dice de qué alumno habla el fallo; si no se conoce el nombre, «de este alumno». */
export function mensajeErrorCuenta(nombre: string | null): string {
	return `No se pudo cargar la cuenta ${nombre ? `de ${nombre}` : 'de este alumno'}. Revisa tu conexión e inténtalo de nuevo.`;
}
// #endregion

// #region Orden en cliente
export type Orden = { key: string; descendente: boolean } | null;

/** Alterna asc → desc → sin orden, igual que «¿Quiénes deben?» (ahí lo ordena el servidor). */
export function siguienteOrden(actual: Orden, key: string): Orden {
	if (actual?.key !== key) return { key, descendente: false };
	return actual.descendente ? null : { key, descendente: true };
}

type Valor = string | number | null;

/** Ordena una copia: `null` va siempre al final, en cualquier sentido. Sin orden, respeta el del servidor. */
export function ordenar<T>(filas: readonly T[], orden: Orden, valorDe: (fila: T, key: string) => Valor): T[] {
	if (!orden) return [...filas];
	const signo = orden.descendente ? -1 : 1;
	return [...filas].sort((a, b) => {
		const va = valorDe(a, orden.key);
		const vb = valorDe(b, orden.key);
		if (va === null && vb === null) return 0;
		if (va === null) return 1;
		if (vb === null) return -1;
		if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * signo;
		return String(va).localeCompare(String(vb), 'es') * signo;
	});
}
// #endregion
