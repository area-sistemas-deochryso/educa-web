// #region Imports
import type { ConsultaDniDatos, ConsultaDniResultado } from '@data/models';
import type { BloquePersona, PersonaForm } from './ficha-form.model';
import { documentoNormalizado } from './ficha-form.payload';
// #endregion

// #region Tipos
/** Bloque del formulario con nombres y apellidos; `postulante` existe como tipo pero nunca se consulta. */
export type BloqueConsulta = 'postulante' | BloquePersona;
/**
 * Bloques que se consultan: solo los adultos (padre, madre, apoderado). El postulante es menor de edad y su DNI nunca
 * sale hacia un tercero: sus nombres siempre se escriben a mano (Ley 29733; decisión del usuario, 2026-12-30).
 */
export const BLOQUES_CONSULTA: readonly BloqueConsulta[] = ['padre', 'madre', 'apoderado'];

/** Lo único que la fuente sabe a partir del DNI (xrepo-130). */
export const CAMPOS_DNI = ['nombres', 'apellidoPaterno', 'apellidoMaterno'] as const;
export type CampoDni = (typeof CAMPOS_DNI)[number];
export type ValoresDni = Record<CampoDni, string>;

/** Qué campos de un bloque quedaron verificados por la consulta, y el DNI al que pertenece esa verificación. */
export interface BloqueoDni {
	readonly dni: string;
	readonly campos: readonly CampoDni[];
}
// #endregion

// #region Reglas
const DNI_COMPLETO = /^\d{8}$/;
const TEXTO_CUOTA = 'Límite de consultas alcanzado.';
const TEXTO_NO_DISPONIBLE = 'No se pudo consultar ahora.';

/** Texto para cualquier fallo que no sea cupo agotado (red, 4xx/5xx, rate limit por usuario). No aconseja reintentar. */
export const MENSAJE_NO_DISPONIBLE = TEXTO_NO_DISPONIBLE;

/** El DNI normalizado si hay que consultar (tipo DNI y exactamente 8 dígitos); `null` en cualquier otro caso. */
export function dniConsultable(tipo: PersonaForm['documentoTipo'], numero: string): string | null {
	if (tipo !== 'DNI') return null;
	const limpio = documentoNormalizado(numero);
	return DNI_COMPLETO.test(limpio) ? limpio : null;
}

/** Origen «sistema»: una persona ya guardada, escrita antes por el personal (sin verificar). Cualquier otro es una fuente verificada. */
export const ORIGEN_SISTEMA = 'SISTEMA';

/**
 * Aplica lo que devolvió la consulta. Origen `SISTEMA` (sin verificar): rellena solo lo vacío y no bloquea nada. Cualquier
 * otro origen (CACHE o proveedor = verificado): pisa los campos con el valor NO vacío de la fuente y devuelve esos mismos
 * campos como `bloqueados`; un campo que la fuente no trajo (p. ej. apellido materno ausente) no se toca ni se bloquea.
 * Sin ningún cambio, `valores` es el mismo objeto.
 */
export function aplicarConsulta<T extends ValoresDni>(
	actual: T,
	datos: ConsultaDniDatos,
	origen: string | null | undefined,
): { valores: T; bloqueados: CampoDni[] } {
	const fuente: ValoresDni = {
		nombres: datos.nombres,
		apellidoPaterno: datos.apellidoPaterno,
		apellidoMaterno: datos.apellidoMaterno ?? '',
	};
	const verificado = (origen ?? ORIGEN_SISTEMA).trim().toUpperCase() !== ORIGEN_SISTEMA;
	const bloqueados: CampoDni[] = [];
	let valores = actual;
	for (const campo of CAMPOS_DNI) {
		const valor = (fuente[campo] ?? '').trim();
		if (valor === '') continue;
		if (verificado) {
			bloqueados.push(campo);
			if (actual[campo] !== valor) valores = { ...valores, [campo]: valor };
		} else if (actual[campo].trim() === '') {
			valores = { ...valores, [campo]: valor };
		}
	}
	return { valores, bloqueados };
}

/**
 * Aviso informativo de una consulta: solo cupo agotado y fuente no disponible lo tienen. «Sin dato» y «deshabilitado»
 * no dicen nada (la ficha sigue en manual en silencio). Nunca aconseja reintentar.
 */
export function mensajeDeConsulta(r: ConsultaDniResultado): string | null {
	if (r.estado === 'CUOTA_AGOTADA') return r.mensaje?.trim() || TEXTO_CUOTA;
	if (r.estado === 'NO_DISPONIBLE') return r.mensaje?.trim() || TEXTO_NO_DISPONIBLE;
	return null;
}
// #endregion
