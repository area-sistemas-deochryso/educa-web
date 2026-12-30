// #region Imports
import type {
	FaltantePromocion,
	FichaDetalle,
	PersonaFichaDetalle,
	PromocionFichaResultado,
	SalonAdminListDto,
} from '@data/models';
import { FICHA_ERROR } from '@data/models';
import { documentoVisible } from './fichas-lista.logic';
// #endregion

// #region Efecto antes de escribir
/** Lo que la promoción va a hacer, en el orden en que la persona lo lee antes de confirmar. */
export interface EfectoPromocion {
	estudiante: { nombre: string; documento: string | null; grado: string | null; anio: number };
	/** «Padre: García, Carlos». Solo las personas que la ficha trae. */
	familiares: string[];
	/** Quién queda como apoderado del estudiante (el responsable económico) y su correo; `null` si la ficha no lo tiene. */
	apoderado: { nombre: string; correo: string | null } | null;
}

/** «García Pérez, Carlos»: el mismo orden que la lista de fichas. */
const nombreCompleto = (nombres: string, paterno: string, materno: string | null): string =>
	`${paterno}${materno ? ` ${materno}` : ''}, ${nombres}`;

const nombrePersona = (p: PersonaFichaDetalle): string => nombreCompleto(p.nombres, p.apellidoPaterno, p.apellidoMaterno);

/** El responsable económico es el padre, la madre u otra persona según `responsableRol` (el apoderado es el tercer familiar; `OTRO` es legado). */
function responsableDe(d: FichaDetalle): PersonaFichaDetalle | null {
	if (d.responsableRol === 'PADRE') return d.padre;
	if (d.responsableRol === 'MADRE') return d.madre;
	if (d.responsableRol === 'APODERADO') return d.apoderado ?? null;
	if (d.responsableRol === 'OTRO') return d.responsable;
	return null;
}

export function efectoPromocion(d: FichaDetalle): EfectoPromocion {
	const familiares: string[] = [];
	if (d.padre) familiares.push(`Padre: ${nombrePersona(d.padre)}`);
	if (d.madre) familiares.push(`Madre: ${nombrePersona(d.madre)}`);
	if (d.apoderado) familiares.push(`Apoderado${d.apoderadoParentesco ? ` (${d.apoderadoParentesco})` : ''}: ${nombrePersona(d.apoderado)}`);
	if (d.responsableRol === 'OTRO' && d.responsable) familiares.push(`Responsable económico: ${nombrePersona(d.responsable)}`);
	const responsable = responsableDe(d);
	return {
		estudiante: {
			nombre: nombreCompleto(d.nombres, d.apellidoPaterno, d.apellidoMaterno),
			documento: documentoVisible(d.documentoTipo, d.documentoNumero),
			grado: d.grado,
			anio: d.anio,
		},
		familiares,
		apoderado: responsable ? { nombre: nombrePersona(responsable), correo: d.responsableCorreo?.trim() || null } : null,
	};
}
// #endregion

// #region Salón
export interface OpcionSalonPromocion {
	id: number;
	nombre: string;
}

const normalizar = (texto: string | null | undefined): string =>
	(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase();

/**
 * Salones del año para elegir al promover: primero los del grado de la ficha, luego el resto por grado y sección. La
 * sede se nombra siempre, porque con salón la sede del estudiante es la del salón.
 */
export function opcionesSalonPromocion(
	salones: readonly SalonAdminListDto[],
	gradoFicha: string | null | undefined,
): OpcionSalonPromocion[] {
	const grado = normalizar(gradoFicha);
	const delGrado = (s: SalonAdminListDto): number => (grado !== '' && normalizar(s.grado) === grado ? 0 : 1);
	return salones
		.filter((s) => s.estado)
		.sort((a, b) => delGrado(a) - delGrado(b) || a.gradoOrden - b.gradoOrden || a.seccion.localeCompare(b.seccion, 'es'))
		.map((s) => ({ id: s.id, nombre: `${s.grado} ${s.seccion} · ${s.sede}` }));
}
// #endregion

// #region Resultado
/** Cuál de los tres casos ocurrió: la pantalla lo dice siempre (brief 1004). */
export function textoResultadoPromocion(r: PromocionFichaResultado): string {
	if (r.yaPromovida) return 'Esta ficha ya estaba promovida: es el mismo estudiante, no se creó otro';
	if (r.reactivado) return 'El DNI era de un estudiante inactivo: se reincorporó en vez de crear otro';
	return 'Estudiante creado';
}

/** Sin salón en el año no hay cargo que generar (P123): la oferta solo aparece con salón. */
export const tieneSalon = (r: PromocionFichaResultado): r is PromocionFichaResultado & { salonId: number } =>
	typeof r.salonId === 'number';

/** Un estudiante reincorporado no es nuevo: no se le ofrece la inscripción (`INV-PG06`). */
export const ofreceInscripcion = (r: PromocionFichaResultado): boolean => r.esNuevo;

export const enlaceEstudiante = (estudianteId: number): (string | number)[] => [
	'/intranet/admin/pagos/estado-cuenta',
	estudianteId,
];
// #endregion

// #region Errores
export interface ErrorHttpPromocion {
	status?: number;
	error?: {
		errorCode?: string;
		data?: { faltantes?: FaltantePromocion[]; estudianteId?: number } | null;
	} | null;
}

/** Qué le pasó a la promoción y qué puede hacer la persona. Nunca se muestra el texto crudo del servidor. */
export type ErrorPromocion =
	| { tipo: 'incompleta'; faltantes: FaltantePromocion[] }
	| { tipo: 'estudiante'; mensaje: string; estudianteId: number | null }
	| { tipo: 'general'; mensaje: string };

const MENSAJES: Readonly<Record<string, string>> = {
	[FICHA_ERROR.PostulanteEsEstudiante]:
		'El DNI de esta ficha ya es de un estudiante activo: no se promueve. Si es una reinscripción, trabaja con ese estudiante; si no, corrige el DNI en la ficha.',
	[FICHA_ERROR.PostulanteEgresado]:
		'El DNI de esta ficha es de un estudiante egresado, y un egresado no se reincorpora. Revisa el DNI de la ficha.',
	[FICHA_ERROR.DescartadaReabrirPrimero]: 'La ficha está descartada: reábrela antes de promoverla.',
	[FICHA_ERROR.NoEncontrada]: 'La ficha ya no existe.',
};

const MENSAJE_COMPETENCIA =
	'La ficha cambió mientras la promovías. Cierra, vuelve a abrirla y revisa los datos antes de repetir.';
const MENSAJE_RED =
	'No hubo respuesta del servidor. Repetir es seguro: si la ficha ya se promovió, devuelve el mismo estudiante.';
const MENSAJE_GENERICO = 'No se pudo promover la ficha. Intenta de nuevo.';

export function clasificarErrorPromocion(err: ErrorHttpPromocion | null | undefined): ErrorPromocion {
	if (!err) return { tipo: 'general', mensaje: MENSAJE_GENERICO };
	if (err.status === 0) return { tipo: 'general', mensaje: MENSAJE_RED };
	if (err.status === 409) return { tipo: 'general', mensaje: MENSAJE_COMPETENCIA };
	const codigo = err.error?.errorCode;
	if (codigo === FICHA_ERROR.PromocionIncompleta) {
		const faltantes = err.error?.data?.faltantes ?? [];
		return faltantes.length > 0
			? { tipo: 'incompleta', faltantes }
			: { tipo: 'general', mensaje: 'Faltan datos para promover la ficha. Revísala y completa lo exigido.' };
	}
	if (codigo === FICHA_ERROR.PostulanteEsEstudiante || codigo === FICHA_ERROR.PostulanteEgresado) {
		return { tipo: 'estudiante', mensaje: MENSAJES[codigo], estudianteId: err.error?.data?.estudianteId ?? null };
	}
	return { tipo: 'general', mensaje: (codigo && MENSAJES[codigo]) || MENSAJE_GENERICO };
}
// #endregion
