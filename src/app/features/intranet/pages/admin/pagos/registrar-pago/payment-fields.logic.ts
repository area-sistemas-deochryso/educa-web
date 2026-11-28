// #region Imports
import type { CampoObligatorio, CampoPago } from './registrar-pago.logic';
// #endregion

// #region Campos señalados (A1-P09)
/**
 * Campo del formulario que señala cada `errorCode` de `POST /api/pagos`. Solo los que nombran un dato que la persona
 * escribe: los del reparto, la idempotencia o la configuración del año no apuntan a ningún campo.
 */
const FIELDS_BY_ERROR_CODE: Readonly<Record<string, readonly CampoPago[]>> = {
	PAGO_MONTO_INVALIDO: ['monto'],
	PAGO_MINIMO_NO_ALCANZADO: ['monto'],
	PAGO_FECHA_FUTURA: ['fecha'],
	PAGO_MEDIO_INVALIDO: ['medio'],
	PAGO_COMPROBANTE_REQUERIDO: ['comprobante'],
	PAGO_IDENTIFICACION_INCOMPLETA: ['hora', 'banco'],
	PAGO_OPERACION_DUPLICADA: ['banco', 'operacion'],
};

/** Campos que señala el rechazo del servidor; ninguno sin `errorCode` o con uno que no nombra un dato del formulario. */
export function fieldsFlaggedByServer(errorCode: string | null | undefined): readonly CampoPago[] {
	return (errorCode && FIELDS_BY_ERROR_CODE[errorCode]) || [];
}

export interface InvalidFieldsInput {
	/** Obligatorios que faltan ahora. */
	missing: readonly CampoObligatorio[];
	/** Campos que la persona ya visitó: un faltante solo se marca después de salir de él. */
	touched: ReadonlySet<CampoPago>;
	/** `errorCode` del último rechazo del registro, mientras su mensaje siga en pantalla. */
	errorCode: string | null;
}

/** Campos que llevan `aria-invalid`: faltantes ya visitados y los que señaló el servidor. */
export function invalidFields({ missing, touched, errorCode }: InvalidFieldsInput): ReadonlySet<CampoPago> {
	const invalid = new Set<CampoPago>(fieldsFlaggedByServer(errorCode));
	for (const field of missing) if (touched.has(field)) invalid.add(field);
	return invalid;
}
// #endregion
