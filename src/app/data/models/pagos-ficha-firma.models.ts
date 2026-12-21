import type { FichaFirmaEstado } from './pagos-ficha.models';

// Firma en pantalla de la ficha de inscripción (xrepo-125 F8/F10, INV-PG28). Contrato: api-catalog.md «Firma en pantalla».

/** Quién firma: el padre o la madre; solo si no hay ninguno, el apoderado responsable con documento. */
export const FICHA_FIRMANTE_ROL = {
	Padre: 'PADRE',
	Madre: 'MADRE',
	Apoderado: 'APODERADO',
} as const;
export type FichaFirmanteRol = (typeof FICHA_FIRMANTE_ROL)[keyof typeof FICHA_FIRMANTE_ROL];

/** Quien puede firmar hoy. El documento viaja solo a esta pantalla (INV-PG21): no se registra en logs. */
export interface FichaFirmante {
	rol: FichaFirmanteRol;
	nombreCompleto: string;
	documentoTipo: string | null;
	documentoNumero: string | null;
	/** Tiene una firma vigente (cada firmante firma por separado; basta una para que la ficha quede firmada). */
	firmada: boolean;
}

/** Una firma del historial; solo la `vigente` cuenta, las anteriores se conservan. */
export interface FichaFirmaHistorial {
	id: number;
	vigente: boolean;
	firmanteRol: FichaFirmanteRol;
	firmanteNombre: string;
	textoProvisional: boolean;
	capturadaPor: string;
	fecha: string;
}

/** `GET` y `POST /api/pagos/fichas/{id}/firma`. `firmantes` vacío = falta registrar quién puede firmar. */
export interface FichaFirmaDatos {
	fichaId: number;
	estado: FichaFirmaEstado;
	textoAceptado: string;
	textoProvisional: boolean;
	/** Versión del texto + datos que se muestran: se devuelve tal cual al firmar. */
	version: string;
	firmantes: FichaFirmante[];
	faltaSede: boolean;
	rowVersion: string;
	firmas: FichaFirmaHistorial[];
}

/** Foto de los datos de la ficha tal como estaban al firmar. */
export interface FichaFirmaFoto {
	datos: Record<string, unknown> | null;
	sede: string | null;
	grado: string | null;
}

/** `GET /api/pagos/fichas/{id}/firma/{firmaId}`: lo congelado. La imagen se pide aparte, como blob. */
export interface FichaFirmaCongelada {
	firma: FichaFirmaHistorial;
	textoAceptado: string;
	foto: FichaFirmaFoto;
}

export const FICHA_FIRMA_ERROR = {
	ImagenInvalida: 'FICHA_FIRMA_IMAGEN_INVALIDA',
	FirmanteInvalido: 'FICHA_FIRMA_FIRMANTE_INVALIDO',
	SinSede: 'FICHA_FIRMA_SIN_SEDE',
	DatosCambiaron: 'FICHA_FIRMA_DATOS_CAMBIARON',
	NoEncontrada: 'FICHA_FIRMA_NO_ENCONTRADA',
} as const;

/** Tope del PNG que acepta el servidor (500 KB). */
export const FICHA_FIRMA_MAX_BYTES = 500 * 1024;
