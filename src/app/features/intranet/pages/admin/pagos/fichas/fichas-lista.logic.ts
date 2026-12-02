// #region Imports
import type { EduTagSeverity } from '@edu-ui';
import type { FichaDocumentoTipo, FichaSituacion } from '@data/models';
import { FICHA_ERROR, FICHA_SITUACION } from '@data/models';
// #endregion

// #region Situación
export const SITUACION_ETIQUETA: Readonly<Record<FichaSituacion, string>> = {
	[FICHA_SITUACION.EnProceso]: 'En proceso',
	[FICHA_SITUACION.Promovido]: 'Promovido',
	[FICHA_SITUACION.Descartado]: 'Descartado',
};

export const SITUACION_SEVERIDAD: Readonly<Record<FichaSituacion, EduTagSeverity>> = {
	[FICHA_SITUACION.EnProceso]: 'info',
	[FICHA_SITUACION.Promovido]: 'success',
	[FICHA_SITUACION.Descartado]: 'secondary',
};

export interface OpcionSituacion {
	valor: FichaSituacion | null;
	etiqueta: string;
}

export const OPCIONES_SITUACION: OpcionSituacion[] = [
	{ valor: null, etiqueta: 'Todas las situaciones' },
	{ valor: FICHA_SITUACION.EnProceso, etiqueta: SITUACION_ETIQUETA.EN_PROCESO },
	{ valor: FICHA_SITUACION.Promovido, etiqueta: SITUACION_ETIQUETA.PROMOVIDO },
	{ valor: FICHA_SITUACION.Descartado, etiqueta: SITUACION_ETIQUETA.DESCARTADO },
];

/** Solo una ficha en proceso se edita; las promovidas y las descartadas se consultan. */
export const esEditable = (situacion: FichaSituacion): boolean => situacion === FICHA_SITUACION.EnProceso;
// #endregion

// #region Año
export interface OpcionAnio {
	valor: number | null;
	etiqueta: string;
}

/**
 * Años ofrecidos en el filtro: el siguiente (la inscripción se llena a fines del año anterior), el actual y los dos
 * anteriores. «Todos los años» va primero. El servidor acepta 2020-2100 (`FICHA_ANIO_INVALIDO`).
 */
export function opcionesAnio(hoy: Date): OpcionAnio[] {
	const actual = hoy.getFullYear();
	const anios = [actual + 1, actual, actual - 1, actual - 2];
	return [{ valor: null, etiqueta: 'Todos los años' }, ...anios.map((a) => ({ valor: a, etiqueta: String(a) }))];
}
// #endregion

// #region Documento
const ETIQUETA_DOCUMENTO: Readonly<Record<FichaDocumentoTipo, string>> = {
	DNI: 'DNI',
	CE: 'CE',
	OTRO: 'Doc.',
};

/** «DNI 12345678», «CE 001234567»; `null` si la ficha no tiene documento (no se inventa un guion). */
export function documentoVisible(tipo: FichaDocumentoTipo | null, numero: string | null): string | null {
	const limpio = numero?.trim();
	if (!tipo || !limpio) return null;
	return `${ETIQUETA_DOCUMENTO[tipo]} ${limpio}`;
}
// #endregion

// #region Errores de descartar y reabrir
export type AccionFicha = 'descartar' | 'reabrir';

export interface ErrorHttpFicha {
	status?: number;
	error?: { errorCode?: string } | null;
}

const MENSAJE_GENERICO: Readonly<Record<AccionFicha, string>> = {
	descartar: 'No se pudo descartar la ficha. Intenta de nuevo.',
	reabrir: 'No se pudo reabrir la ficha. Intenta de nuevo.',
};

const MENSAJE_RED: Readonly<Record<AccionFicha, string>> = {
	descartar: 'No hubo respuesta del servidor. Se recargó la lista: revisa si la ficha quedó descartada antes de repetir.',
	reabrir: 'No hubo respuesta del servidor. Se recargó la lista: revisa si la ficha quedó reabierta antes de repetir.',
};

const MENSAJES_POR_CODIGO: Readonly<Record<string, string>> = {
	[FICHA_ERROR.Promovida]: 'La ficha ya se promovió a estudiante: no se puede cambiar.',
	[FICHA_ERROR.NoEncontrada]: 'La ficha ya no existe. Se recargó la lista.',
	[FICHA_ERROR.PostulanteEsEstudiante]:
		'El documento de este postulante ya pertenece a un estudiante activo: no se puede reabrir la ficha.',
};

const MENSAJE_COMPETENCIA = 'Otra persona modificó la ficha al mismo tiempo. Se recargó la lista: revísala y vuelve a intentarlo.';

/** Mensaje en español por `errorCode`. Nunca se muestra el texto crudo del servidor. */
export function mensajeDeErrorFicha(err: ErrorHttpFicha | null | undefined, accion: AccionFicha): string {
	if (!err) return MENSAJE_GENERICO[accion];
	if (err.status === 0) return MENSAJE_RED[accion];
	if (err.status === 409) return MENSAJE_COMPETENCIA;
	const codigo = err.error?.errorCode;
	return (codigo && MENSAJES_POR_CODIGO[codigo]) || MENSAJE_GENERICO[accion];
}
// #endregion
