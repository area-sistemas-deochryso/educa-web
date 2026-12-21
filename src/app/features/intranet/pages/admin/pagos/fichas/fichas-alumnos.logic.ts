// #region Imports
import type { EduTagSeverity } from '@edu-ui';
import type { FichaAlumnoEstado, FichaAlumnoItem, FichaFirmaEstado, FichaPeriodo } from '@data/models';
import { FICHA_ALUMNO_ESTADO, FICHA_ERROR, FICHA_PERIODO } from '@data/models';
// #endregion

// #region Filtros
export interface OpcionEstadoAlumno {
	valor: FichaAlumnoEstado | null;
	etiqueta: string;
}

export const OPCIONES_ESTADO_ALUMNO: OpcionEstadoAlumno[] = [
	{ valor: null, etiqueta: 'Todos los alumnos' },
	{ valor: FICHA_ALUMNO_ESTADO.SinFicha, etiqueta: 'Sin ficha' },
	{ valor: FICHA_ALUMNO_ESTADO.ConFicha, etiqueta: 'Con ficha' },
	{ valor: FICHA_ALUMNO_ESTADO.Pendiente, etiqueta: 'Pendiente de firma' },
	{ valor: FICHA_ALUMNO_ESTADO.Firmada, etiqueta: 'Firmada' },
];

export interface OpcionPeriodo {
	valor: FichaPeriodo;
	etiqueta: string;
}

export const OPCIONES_PERIODO: OpcionPeriodo[] = [
	{ valor: FICHA_PERIODO.Regular, etiqueta: 'Regular (marzo a diciembre)' },
	{ valor: FICHA_PERIODO.Verano, etiqueta: 'Verano (enero y febrero)' },
];

/** Años ofrecidos: el siguiente (la inscripción se llena a fines del año anterior), el actual y el anterior. */
export function aniosAlumnos(hoy: Date): number[] {
	const actual = hoy.getFullYear();
	return [actual + 1, actual, actual - 1];
}
// #endregion

// #region Fila
export interface EstadoFichaFila {
	etiqueta: string;
	severidad: EduTagSeverity;
}

/** El BE omite `fichaId`/`firmaEstado` cuando son `null`: ausente y `null` significan lo mismo. */
/** «Sin ficha» (aún no se abrió), «Pendiente de firma» o «Firmada»: lo que la persona necesita ver de un vistazo. */
export function estadoDeFila(fila: Pick<FichaAlumnoItem, 'fichaId' | 'firmaEstado'>): EstadoFichaFila {
	if (fila.fichaId == null) return { etiqueta: 'Sin ficha', severidad: 'secondary' };
	return fila.firmaEstado === 'FIRMADA'
		? { etiqueta: 'Firmada', severidad: 'success' }
		: { etiqueta: 'Pendiente de firma', severidad: 'warn' };
}

export const etiquetaFirma = (estado: FichaFirmaEstado | null | undefined): string =>
	estado === 'FIRMADA' ? 'Firmada' : estado === 'PENDIENTE' ? 'Pendiente de firma' : 'Sin firma';

/** «Abrir ficha» si aún no existe y se crea precargada; «Ver ficha» si ya existe. */
export const verboDeFila = (fila: Pick<FichaAlumnoItem, 'fichaId'>): string => (fila.fichaId == null ? 'Abrir ficha' : 'Ver ficha');
// #endregion

// #region Errores al abrir la ficha
export interface ErrorHttpAbrir {
	status?: number;
	error?: { errorCode?: string } | null;
}

const MENSAJE_GENERICO = 'No se pudo abrir la ficha del alumno. Intenta de nuevo.';
const MENSAJE_RED = 'No hubo respuesta del servidor. Revisa tu conexión e intenta de nuevo.';
const MENSAJE_COMPETENCIA = 'Otra persona estaba abriendo la misma ficha. Se recargó la lista: ábrela de nuevo.';

const MENSAJES_POR_CODIGO: Readonly<Record<string, string>> = {
	[FICHA_ERROR.EstudianteNoEncontrado]: 'El alumno ya no existe. Se recargó la lista.',
	[FICHA_ERROR.EstudianteInactivo]:
		'El alumno está inactivo y no tiene cargos vigentes en ese año y periodo: no se abre su ficha.',
	[FICHA_ERROR.PostulanteDuplicado]:
		'Hay una ficha de postulante con este documento en ese año y periodo que no se pudo enlazar. Revísala en la lista de postulantes.',
	FICHA_ANIO_INVALIDO: 'El año debe estar entre 2020 y 2100.',
};

/** Mensaje en español por `errorCode`. Nunca se muestra el texto crudo del servidor. */
export function mensajeDeErrorAbrir(err: ErrorHttpAbrir | null | undefined): string {
	if (!err) return MENSAJE_GENERICO;
	if (err.status === 0) return MENSAJE_RED;
	const codigo = err.error?.errorCode;
	if (codigo && MENSAJES_POR_CODIGO[codigo]) return MENSAJES_POR_CODIGO[codigo];
	if (err.status === 409) return MENSAJE_COMPETENCIA;
	return MENSAJE_GENERICO;
}
// #endregion
