// #region Imports
import type { PagoMedio, RegistrarPagoPayload, RepartoAplicacion } from '@data/models';
import { etiquetaConcepto, normalizarConcepto } from '@shared/utils';
// #endregion

/**
 * Lógica pura de «Registrar pago»: cuadre del reparto, mapeo de errores y clave de idempotencia.
 * Sin Angular para poder probarla sola.
 */

// #region Dinero
/** Todo el cuadre se hace en centavos enteros; nunca en punto flotante (contrato, «Hechos»). */
export const toCentavos = (soles: number): number => Math.round(soles * 100);

export const toSoles = (centavos: number): number => centavos / 100;

/** Igualdad de importes al centavo; vacío (`null`) solo es igual a vacío. */
export function mismoImporte(a: number | null, b: number | null): boolean {
	return a === null || b === null ? a === b : toCentavos(a) === toCentavos(b);
}

/** Suma de `montoBase + montoRecargo` de todas las aplicaciones, en centavos. */
export function totalCentavos(aplicaciones: readonly RepartoAplicacion[]): number {
	return aplicaciones.reduce((sum, a) => sum + toCentavos(a.montoBase) + toCentavos(a.montoRecargo), 0);
}

/** Cuánto falta (positivo) o sobra (negativo) para que el reparto iguale el monto del pago. */
export function diferenciaCentavos(monto: number, aplicaciones: readonly RepartoAplicacion[]): number {
	return toCentavos(monto) - totalCentavos(aplicaciones);
}

/** Verdadero si el reparto cuadra con el monto y ninguna aplicación queda en negativo. */
export function repartoCuadra(monto: number, aplicaciones: readonly RepartoAplicacion[]): boolean {
	if (aplicaciones.length === 0) return false;
	if (monto <= 0) return false;
	const algunaNegativa = aplicaciones.some((a) => a.montoBase < 0 || a.montoRecargo < 0);
	return !algunaNegativa && diferenciaCentavos(monto, aplicaciones) === 0;
}
// #endregion

// #region Validación del formulario
/** Qué campos de identificación del pago pasan a ser obligatorios según el medio y el N.º de operación. */
export interface RequisitosPago {
	banco: boolean;
	hora: boolean;
}

/**
 * INV-PG03: sin N.º de operación (y fuera de efectivo) el pago se identifica por fecha, hora, monto y banco de origen,
 * así que banco y hora son obligatorios. Vale igual para Transferencia, Depósito, Yape, Plin y Otro (el BE no distingue
 * entre ellos); en efectivo no aplica. Sin medio elegido todavía no se exige nada: ya falta «el medio de pago».
 */
export function requisitosPago(medio: PagoMedio | null, numeroOperacion: string): RequisitosPago {
	const seIdentificaPorBancoYHora = medio !== null && medio !== 'EFECTIVO' && numeroOperacion.trim() === '';
	return { banco: seIdentificaPorBancoYHora, hora: seIdentificaPorBancoYHora };
}

export interface DatosParaValidar {
	monto: number;
	fechaValida: boolean;
	medio: PagoMedio | null;
	hora: string | null;
	banco: string;
	numeroOperacion: string;
	comprobante: string;
}

/** Campos del formulario «3. Datos del pago» que pueden faltar o que el servidor puede señalar (A1-P09). */
export type CampoPago = 'monto' | 'fecha' | 'medio' | 'hora' | 'banco' | 'operacion' | 'comprobante';
/** El N.º de operación nunca es obligatorio: solo lo puede señalar el servidor (operación duplicada). */
export type CampoObligatorio = Exclude<CampoPago, 'operacion'>;

/** Nombre corto de cada obligatorio, para la barra «Faltan: monto, medio…» (cada uno lleva al campo). */
const NOMBRE_CORTO: Readonly<Record<CampoObligatorio, string>> = {
	monto: 'monto',
	fecha: 'fecha',
	medio: 'medio',
	hora: 'hora',
	banco: 'banco de origen',
	comprobante: 'comprobante',
};

export const nombreCortoFaltante = (campo: CampoObligatorio): string => NOMBRE_CORTO[campo];

const NOMBRE_FALTANTE: Readonly<Record<CampoObligatorio, string>> = {
	monto: 'el monto',
	fecha: 'la fecha',
	medio: 'el medio de pago',
	hora: 'la hora',
	banco: 'el banco de origen',
	comprobante: 'el comprobante',
};

/**
 * Obligatorios del contrato que aún faltan, como campos. Vacío = se puede enviar.
 * El orden es el del formulario: monto, fecha, medio, hora, banco, comprobante.
 */
export function camposObligatoriosFaltantes(datos: DatosParaValidar): CampoObligatorio[] {
	const faltan: CampoObligatorio[] = [];
	const requisitos = requisitosPago(datos.medio, datos.numeroOperacion);
	if (toCentavos(datos.monto) <= 0) faltan.push('monto');
	if (!datos.fechaValida) faltan.push('fecha');
	if (datos.medio === null) faltan.push('medio');
	if (requisitos.hora && !datos.hora) faltan.push('hora');
	if (requisitos.banco && !datos.banco.trim()) faltan.push('banco');
	if (!datos.comprobante.trim()) faltan.push('comprobante');
	return faltan;
}

/** Los mismos faltantes, redactados para «Falta completar: …». */
export function camposFaltantes(datos: DatosParaValidar): string[] {
	return camposObligatoriosFaltantes(datos).map((campo) => NOMBRE_FALTANTE[campo]);
}

/** Filtro de teclado del monto: deja pasar teclas con nombre (Backspace, Tab, flechas…), atajos y `0-9 . ,`. */
export function teclaPermitidaEnMonto(tecla: string, conAtajo: boolean): boolean {
	return conAtajo || tecla.length > 1 || /^[0-9.,]$/.test(tecla);
}
// #endregion

// #region Cobro rápido de matrícula
/** Concepto a precargar desde un atajo («Cobrar matrícula» / «Cobrar inscripción»). */
export type ConceptoCobroRapido = 'MATRICULA' | 'INSCRIPCION';

export const esConcepto = (concepto: string, codigo: ConceptoCobroRapido): boolean =>
	normalizarConcepto(concepto) === codigo;

/** Lee el `?concepto=` de la ruta; cualquier otro valor se ignora. */
export function conceptoDeRuta(valor: string | null): ConceptoCobroRapido | null {
	const limpio = valor ? normalizarConcepto(valor) : '';
	return limpio === 'MATRICULA' || limpio === 'INSCRIPCION' ? limpio : null;
}

export interface CargoCobrable {
	cargoId: number;
	concepto: string;
	cuota: string | null;
	saldo: number;
	datoConfirmado: boolean;
	estado: string;
}

/** Cargos de los conceptos pedidos que aún se pueden cobrar o que bloquean el cobro por estar «sin dato». */
export interface PrecargaCobro {
	conceptos: readonly ConceptoCobroRapido[];
	cobrables: CargoCobrable[];
	sinConfirmar: CargoCobrable[];
	/** Suma de saldos de los cobrables, en soles. */
	monto: number;
}

export function precargarCobro(
	cargos: readonly CargoCobrable[],
	conceptos: readonly ConceptoCobroRapido[],
): PrecargaCobro {
	const delConcepto = cargos.filter((c) => conceptos.some((k) => esConcepto(c.concepto, k)));
	const sinConfirmar = delConcepto.filter((c) => !c.datoConfirmado);
	const cobrables = delConcepto.filter((c) => c.datoConfirmado && c.estado !== 'Pagado' && toCentavos(c.saldo) > 0);
	const monto = toSoles(cobrables.reduce((sum, c) => sum + toCentavos(c.saldo), 0));
	return { conceptos, cobrables, sinConfirmar, monto };
}

const nombreDeCargo = (c: { concepto: string; cuota?: string | null }): string =>
	c.cuota ? `${etiquetaConcepto(c.concepto)} · cuota ${c.cuota}` : etiquetaConcepto(c.concepto);

/** Mensaje de «cargo con datos sin confirmar» que nombra el cargo y dice dónde confirmarlo. */
export function mensajeSinConfirmar(cargos: readonly { concepto: string; cuota?: string | null }[]): string {
	if (cargos.length === 0) return MENSAJES_POR_CODIGO['PAGO_CARGO_NO_APLICABLE'];
	const nombres = cargos.map((c) => `«${nombreDeCargo(c)}»`).join(', ');
	return cargos.length === 1
		? `El cargo ${nombres} tiene datos sin confirmar y no se puede cobrar todavía. Confírmalo en «Cargos por confirmar» y vuelve a intentarlo.`
		: `Estos cargos tienen datos sin confirmar: ${nombres}. Confírmalos en «Cargos por confirmar» antes de cobrar.`;
}

/**
 * `PAGO_CARGO_NO_APLICABLE` no dice qué cargo falló: con uno solo en el reparto se nombra; con varios se lista
 * el reparto como candidatos para que la persona sepa dónde mirar.
 */
export function mensajeCargoNoAplicable(aplicaciones: readonly { concepto: string; cuota: string | null }[]): string {
	if (aplicaciones.length === 0) return MENSAJES_POR_CODIGO['PAGO_CARGO_NO_APLICABLE'];
	if (aplicaciones.length === 1) return mensajeSinConfirmar(aplicaciones);
	const nombres = aplicaciones.map((c) => `«${nombreDeCargo(c)}»`).join(', ');
	return `Uno de los cargos del reparto tiene datos sin confirmar (${nombres}). Confírmalo en «Cargos por confirmar» o quítalo del reparto.`;
}

/**
 * El reparto propuesto sirve para el cobro rápido solo si cubre exactamente los cargos precargados
 * (ni uno más, ni uno menos) y cuadra con el monto.
 */
export function repartoCoincideConPrecarga(
	aplicaciones: readonly RepartoAplicacion[],
	cobrables: readonly { cargoId: number }[],
	monto: number,
): boolean {
	const esperados = new Set(cobrables.map((c) => c.cargoId));
	const recibidos = new Set(aplicaciones.map((a) => a.cargoId));
	return (
		esperados.size === recibidos.size && [...esperados].every((id) => recibidos.has(id)) && repartoCuadra(monto, aplicaciones)
	);
}

export const COMPROBANTE_EFECTIVO = 'S/N';

/**
 * Comprobante sugerido al cambiar de medio: en efectivo propone «S/N» si está vacío; al dejar el efectivo
 * retira el «S/N» que el sistema puso, sin tocar un comprobante escrito a mano.
 */
export function comprobanteSugerido(medio: PagoMedio, actual: string): string {
	if (medio === 'EFECTIVO') return actual.trim() === '' ? COMPROBANTE_EFECTIVO : actual;
	return actual.trim().toUpperCase() === COMPROBANTE_EFECTIVO ? '' : actual;
}
// #endregion

// #region Payload
/** Fecha local como `yyyy-MM-dd` (sin pasar por UTC, para no correr el día). */
export function isoLocal(fecha: Date): string {
	const y = fecha.getFullYear();
	const m = String(fecha.getMonth() + 1).padStart(2, '0');
	const d = String(fecha.getDate()).padStart(2, '0');
	return `${y}-${m}-${d}`;
}

/** Arma el cuerpo de `POST /api/pagos` a partir del formulario. La hora se envía como `HH:mm:ss` (TimeSpan). */
export function armarPayload(datos: {
	monto: number;
	fechaPago: string;
	horaPago: string | null;
	medio: PagoMedio;
	bancoOrigen: string | null;
	numeroOperacion: string | null;
	comprobante: string;
	observaciones: string | null;
	aplicaciones: readonly RepartoAplicacion[];
}): RegistrarPagoPayload {
	return {
		monto: toSoles(toCentavos(datos.monto)),
		fechaPago: datos.fechaPago,
		horaPago: datos.horaPago ? `${datos.horaPago}:00` : null,
		medio: datos.medio,
		bancoOrigen: datos.bancoOrigen?.trim() || null,
		numeroOperacion: datos.numeroOperacion?.trim() || null,
		comprobante: datos.comprobante.trim(),
		observaciones: datos.observaciones?.trim() || null,
		aplicaciones: datos.aplicaciones.map((a) => ({
			cargoId: a.cargoId,
			montoBase: toSoles(toCentavos(a.montoBase)),
			montoRecargo: toSoles(toCentavos(a.montoRecargo)),
		})),
	};
}
// #endregion

// #region Errores
/** Mensaje en español por `errorCode` del BE. Nunca se muestra el texto crudo del servidor. */
const MENSAJES_POR_CODIGO: Readonly<Record<string, string>> = {
	PAGO_MONTO_INVALIDO: 'El monto debe ser mayor que cero y tener como máximo dos decimales.',
	PAGO_COMPROBANTE_REQUERIDO: 'El comprobante es obligatorio. Solo un pago en efectivo puede usar «S/N».',
	PAGO_FECHA_FUTURA: 'La fecha del pago no puede ser futura.',
	PAGO_MEDIO_INVALIDO: 'El medio de pago no es válido.',
	PAGO_OPERACION_DUPLICADA: 'Ya hay un pago activo con ese número de operación en el mismo banco.',
	PAGO_IDENTIFICACION_INCOMPLETA:
		'Sin número de operación, el pago se identifica por su banco de origen y su hora: indica ambos.',
	PAGO_APLICACION_SIN_CARGOS: 'El reparto no tiene cargos a los que aplicar el pago.',
	PAGO_APLICACION_SUMA_INVALIDA: 'La suma del reparto debe ser igual al monto del pago.',
	PAGO_APLICACION_EXCEDE_SALDO: 'Un cargo recibe más de lo que le queda pendiente.',
	PAGO_CARGO_NO_APLICABLE: 'Un cargo no se puede pagar todavía: tiene datos sin confirmar.',
	PAGO_MINIMO_NO_ALCANZADO:
		'Un pago parcial debe superar el mínimo que el colegio fijó para el año. Sube el monto o cancela la cuota completa.',
	PAGO_PARAMETRO_ANIO_INEXISTENTE: 'Falta la configuración del año de este pago. Pídela a administración.',
	PAGO_CLAVE_IDEMPOTENCIA_REQUERIDA: 'Falta la clave del intento. Vuelve a enviar el formulario.',
};

const MENSAJE_CONFLICTO =
	'Otro pago se registró sobre el mismo cargo al mismo tiempo. Revisa el reparto y vuelve a proponerlo.';

const CODIGO_EN_CURSO = 'IDEMPOTENCIA_EN_CURSO';

const MENSAJE_EN_CURSO =
	'El pago anterior sigue en curso o no se sabe si se registró. Verifica su estado de cuenta antes de reenviar; si reenvías desde esta pantalla se usa el mismo intento y no se duplica.';

const MENSAJE_RED =
	'No hubo respuesta del servidor. Si reenvías, el pago no se duplica: se usa el mismo intento.';

const MENSAJE_GENERICO = 'No se pudo registrar el pago. Revisa los datos e inténtalo de nuevo.';

export interface ErrorHttpLike {
	status?: number;
	error?: { errorCode?: string } | null;
}

/**
 * `409 IDEMPOTENCIA_EN_CURSO`: el pago sigue en curso o su resultado es desconocido (INV-S06). No es el `409` por
 * cargo en competencia (INV-S05): ese sí es una respuesta definitiva y descarta el intento.
 */
export function esIdempotenciaEnCurso(err: ErrorHttpLike | null | undefined): boolean {
	return err?.status === 409 && err.error?.errorCode === CODIGO_EN_CURSO;
}

/** Tras estos errores el resultado del intento es desconocido, así que el reenvío debe llevar la misma clave. */
export function resultadoDesconocido(err: ErrorHttpLike | null | undefined): boolean {
	return err?.status === 0 || esIdempotenciaEnCurso(err);
}

/** Traduce el error HTTP de `POST /api/pagos` a un mensaje de regla de negocio. */
export function mensajeDeError(err: ErrorHttpLike | null | undefined): string {
	if (!err) return MENSAJE_GENERICO;
	if (err.status === 0) return MENSAJE_RED;
	if (esIdempotenciaEnCurso(err)) return MENSAJE_EN_CURSO;
	if (err.status === 409) return MENSAJE_CONFLICTO;
	const codigo = err.error?.errorCode;
	return (codigo && MENSAJES_POR_CODIGO[codigo]) || MENSAJE_GENERICO;
}
// #endregion

// #region Idempotencia
/**
 * Clave de idempotencia de un intento. El middleware del BE cachea también las respuestas de error
 * 24 h, así que reusar una clave tras cualquier respuesta devuelve ese mismo resultado.
 */
export interface IntentoPago {
	clave: string;
	huella: string;
}

/** Huella del payload sin la clave: si el formulario cambió, el intento es otro. */
export const huellaDe = (payload: RegistrarPagoPayload): string => JSON.stringify(payload);

/**
 * Devuelve la clave a enviar. Se reusa la del intento anterior solo si su resultado es desconocido
 * (sin respuesta, o `409 IDEMPOTENCIA_EN_CURSO`) y el payload no cambió. En cualquier otro caso se genera una clave nueva.
 */
export function claveParaEnvio(
	previo: IntentoPago | null,
	huella: string,
	resultadoDesconocido: boolean,
	generarClave: () => string = () => crypto.randomUUID(),
): IntentoPago {
	if (previo && resultadoDesconocido && previo.huella === huella) return previo;
	return { clave: generarClave(), huella };
}
// #endregion
