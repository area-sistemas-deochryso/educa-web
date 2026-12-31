// #region Imports
import type { FichaSituacion } from '@data/models';
import { FICHA_ERROR } from '@data/models';
// #endregion

/** Forma mínima de un `HttpErrorResponse` del BE: `{ success:false, message, errorCode, data }` en `error`. */
export interface ErrorHttpGuardar {
	status?: number;
	error?: { errorCode?: string; data?: { fichaId?: number; situacion?: FichaSituacion; estudianteId?: number } | null } | null;
}

/** Qué le pasó al guardar y qué puede hacer la persona (INV-PG20, INV-PG22, INV-PG34, INV-S05). */
export type ErrorGuardado =
	| { tipo: 'duplicado'; fichaId: number; situacion: FichaSituacion | null }
	| { tipo: 'estudiante'; estudianteId: number | null }
	| { tipo: 'conflicto' }
	| { tipo: 'general'; mensaje: string };

const MENSAJES_POR_CODIGO: Readonly<Record<string, string>> = {
	[FICHA_ERROR.Promovida]: 'La ficha ya se promovió a estudiante: no se puede modificar.',
	[FICHA_ERROR.DescartadaReabrirPrimero]: 'La ficha está descartada: reábrela antes de modificarla.',
	[FICHA_ERROR.NoEncontrada]: 'La ficha ya no existe.',
	FICHA_ANIO_INVALIDO: 'El año de inscripción debe estar entre 2020 y 2100.',
	FICHA_POSTULANTE_NOMBRE_REQUERIDO: 'Escribe los nombres y el apellido paterno del postulante.',
	FICHA_PERSONA_NOMBRE_REQUERIDO: 'Una persona con datos necesita nombres y apellido paterno.',
	FICHA_DOCUMENTO_INCOMPLETO: 'El tipo y el número de documento van juntos.',
	FICHA_DOCUMENTO_TIPO_INVALIDO: 'El tipo de documento no es válido.',
	FICHA_DOCUMENTO_NUMERO_INVALIDO: 'El número de documento solo admite letras y dígitos, hasta 20.',
	FICHA_PADRE_MADRE_MISMO_DOCUMENTO: 'El padre y la madre no pueden tener el mismo documento.',
	FICHA_RESPONSABLE_INVALIDO: 'Revisa el responsable económico: el rol elegido necesita los datos de esa persona.',
	FICHA_GRADO_INVALIDO: 'El grado elegido ya no existe o está inactivo.',
	[FICHA_ERROR.AlumnoDatoFijo]: 'El año, el periodo y el documento de la ficha de un alumno no se pueden cambiar.',
	[FICHA_ERROR.SedeInvalida]: 'La sede elegida ya no existe o está inactiva.',
	[FICHA_ERROR.DomicilioNoCoincide]:
		'El alumno y la persona con quien vive deben tener el mismo domicilio. Revisa la dirección, el departamento, la provincia y el distrito.',
	FICHA_CAMPO_INVALIDO: 'Hay un dato con formato inválido. Revisa los campos marcados.',
	[FICHA_ERROR.AdjuntoTipoNoPermitido]: 'El documento adjunto debe ser un PDF, JPG o PNG.',
	[FICHA_ERROR.AdjuntoTamanoExcedido]: 'El documento adjunto pesa más de 5 MB.',
	[FICHA_ERROR.AdjuntoVacio]: 'El documento adjunto está vacío.',
};

const MENSAJE_RED = 'No hubo respuesta del servidor. Revisa tu conexión y vuelve a guardar: tus datos siguen en pantalla.';
const MENSAJE_GENERICO = 'No se pudo guardar la ficha. Revisa los datos e intenta de nuevo.';
const MENSAJE_ADJUNTO_GENERICO = 'No se pudo subir el documento adjunto. Intenta de nuevo.';

/** Mensaje en español para un fallo al subir, quitar o descargar el adjunto de la necesidad especial. Nunca el texto crudo del servidor. */
export function mensajeDeErrorAdjunto(err: ErrorHttpGuardar | null | undefined): string {
	if (!err) return MENSAJE_ADJUNTO_GENERICO;
	if (err.status === 0) return MENSAJE_RED;
	const codigo = err.error?.errorCode;
	return (codigo && MENSAJES_POR_CODIGO[codigo]) || MENSAJE_ADJUNTO_GENERICO;
}

/** Nunca se muestra el texto crudo del servidor. */
export function clasificarErrorGuardado(err: ErrorHttpGuardar | null | undefined): ErrorGuardado {
	if (!err) return { tipo: 'general', mensaje: MENSAJE_GENERICO };
	if (err.status === 0) return { tipo: 'general', mensaje: MENSAJE_RED };
	const codigo = err.error?.errorCode;
	const data = err.error?.data ?? null;
	if (codigo === FICHA_ERROR.PostulanteDuplicado && typeof data?.fichaId === 'number') {
		return { tipo: 'duplicado', fichaId: data.fichaId, situacion: data.situacion ?? null };
	}
	if (codigo === FICHA_ERROR.PostulanteEsEstudiante) {
		return { tipo: 'estudiante', estudianteId: typeof data?.estudianteId === 'number' ? data.estudianteId : null };
	}
	if (err.status === 409) return { tipo: 'conflicto' };
	return { tipo: 'general', mensaje: (codigo && MENSAJES_POR_CODIGO[codigo]) || MENSAJE_GENERICO };
}
