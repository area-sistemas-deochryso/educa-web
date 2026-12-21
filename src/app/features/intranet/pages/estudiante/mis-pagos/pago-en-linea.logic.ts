import { CODIGO_FICHA_FIRMA_REQUERIDA } from '@shared/utils';
import type { ErrorHttp } from './mis-pagos.logic';

/**
 * Textos y clasificación de errores del pago en línea. Nunca se muestra el texto crudo del servidor
 * ni el motivo interno de una revisión (INV-EX01). Sin «comisión», «recargo por pagar en línea» ni «cargo» (INV-PG25).
 */

export type TipoErrorIntento =
	| 'red'
	| 'enCurso'
	| 'cuotasCambiaron'
	| 'tope'
	| 'noDisponible'
	| 'verComo'
	| 'fichaFirma'
	| 'otro';

export interface ErrorIntento {
	tipo: TipoErrorIntento;
	texto: string;
}

export const TEXTO_CUOTAS_CAMBIARON = 'Tus cuotas cambiaron. Revisa y elige de nuevo.';
export const TEXTO_EN_CURSO = 'Ya tienes un pago en proceso.';
export const TEXTO_RED_INICIO =
	'No pudimos confirmar que tu pago se inició. No pagues de nuevo todavía: reintenta.';
export const TEXTO_NO_DISPONIBLE = 'El pago en línea aún no está disponible.';
export const TEXTO_VER_COMO =
	'Los pagos solo se hacen entrando con la cuenta del propio estudiante.';
export const TEXTO_GENERICO = 'No pudimos iniciar el pago. Inténtalo de nuevo en unos minutos.';
export const TEXTO_SIGUE_PENDIENTE =
	'Sigue pendiente. Cuando se confirme lo verás en tus pagos registrados.';
export const TEXTO_ESPERANDO = 'Estamos esperando la confirmación.';
export const TEXTO_APROBADO = 'Pago recibido';
export const TEXTO_RECHAZADO = 'El pago no se realizó. Puedes intentarlo con otro medio.';
export const TEXTO_REVISION =
	'El colegio está revisando tu pago. No hace falta que pagues de nuevo.';

export function clasificarErrorIntento(err: ErrorHttp | null | undefined): ErrorIntento {
	const codigo = err?.error?.errorCode;
	const status = err?.status;
	if (codigo === 'PAGO_INTENTO_EN_CURSO') return { tipo: 'enCurso', texto: TEXTO_EN_CURSO };
	if (
		codigo === 'PAGO_INTENTO_CUOTA_SALTADA' ||
		codigo === 'PAGO_INTENTO_CUOTA_NO_PAGABLE' ||
		status === 404
	) {
		return { tipo: 'cuotasCambiaron', texto: TEXTO_CUOTAS_CAMBIARON };
	}
	if (codigo === 'PAGO_INTENTO_TOPE_YAPE_PLIN') return { tipo: 'tope', texto: '' };
	if (codigo === 'PAGO_INTENTO_PASARELA_FAKE_EN_PRODUCCION')
		return { tipo: 'noDisponible', texto: TEXTO_NO_DISPONIBLE };
	// INV-PG29: el texto va en el aviso propio (con año y periodo), no en el aviso genérico del panel.
	if (status === 400 && codigo === CODIGO_FICHA_FIRMA_REQUERIDA) return { tipo: 'fichaFirma', texto: '' };
	if (codigo === 'PAGO_MIS_PAGOS_SIN_VER_COMO') return { tipo: 'verComo', texto: TEXTO_VER_COMO };
	if (status === 0 || (status !== undefined && status >= 500))
		return { tipo: 'red', texto: TEXTO_RED_INICIO };
	return { tipo: 'otro', texto: TEXTO_GENERICO };
}
