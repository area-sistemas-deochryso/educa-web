// #region Imports
import type { FichaRolFamiliar } from '@data/models';
import { CAMPOS_TEXTO_PERSONA, ORDEN_ROLES_FAMILIAR, alternarRol, ordenarRoles, type BloquePersona, type FichaForm, type PersonaForm } from './ficha-form.model';
// #endregion

// #region Tipos
/** Rol de familiar que ofrece el formulario (el rol legado `OTRO` ya no se elige: pasa a apoderado). */
export type RolFamiliarForm = FichaRolFamiliar;

/** Domicilio que comparten el alumno y quienes viven con él (INV-PG34). */
export const CAMPOS_DOMICILIO = ['domicilio', 'departamento', 'provincia', 'distrito', 'ubigeo'] as const;

const BLOQUE_DE_ROL: Readonly<Record<FichaRolFamiliar, BloquePersona>> = {
	PADRE: 'padre',
	MADRE: 'madre',
	APODERADO: 'apoderado',
};
// #endregion

// #region Reglas puras (sin Angular)
/** Bloque de persona de un rol. */
export function bloqueDeRol(rol: FichaRolFamiliar): BloquePersona {
	return BLOQUE_DE_ROL[rol];
}

/** Bloques a los que apuntan los roles, en el orden del papel. */
export function bloquesDeRoles(roles: readonly FichaRolFamiliar[]): BloquePersona[] {
	return ordenarRoles(roles).map(bloqueDeRol);
}

/** De los roles dados, solo los de familiares activos («Cuenta con»), en el orden del papel. */
export function rolesActivos(f: FichaForm, roles: readonly FichaRolFamiliar[]): FichaRolFamiliar[] {
	return ordenarRoles(roles).filter((rol) => f.familiaresActivos[BLOQUE_DE_ROL[rol]]);
}

/** Opciones de «Vive con» que se pueden marcar ahora: los familiares activos. */
export function opcionesViveCon(f: FichaForm): FichaRolFamiliar[] {
	return rolesActivos(f, ORDEN_ROLES_FAMILIAR);
}

/** Opciones de responsable económico: los familiares activos. */
export function opcionesResponsable(f: FichaForm): FichaRolFamiliar[] {
	return rolesActivos(f, ORDEN_ROLES_FAMILIAR);
}

/** Familiares activos, en el orden del papel. */
export function bloquesActivos(f: FichaForm): BloquePersona[] {
	return (['padre', 'madre', 'apoderado'] as const).filter((b) => f.familiaresActivos[b]);
}

/** «Vive con» efectivo: solo los marcados cuyo familiar sigue activo. */
export function viveConActivos(f: FichaForm): FichaRolFamiliar[] {
	return rolesActivos(f, f.viveConRoles);
}

/** Responsables económicos efectivos: solo los marcados cuyo familiar sigue activo. */
export function responsablesActivos(f: FichaForm): FichaRolFamiliar[] {
	return rolesActivos(f, f.responsableRoles);
}

/** Bloques que comparten el domicilio del alumno: los de «Vive con» (activos). Vacío si no se marcó ninguno. */
export function bloquesConDomicilioDelAlumno(f: FichaForm): BloquePersona[] {
	return bloquesDeRoles(viveConActivos(f));
}

/** Una persona totalmente vacía (ni documento, ni nacimiento, ni texto alguno) no se «activa» por heredar el domicilio. */
function estaVacia(p: PersonaForm): boolean {
	return p.documentoNumero.trim() === '' && p.fechaNacimiento === null && CAMPOS_TEXTO_PERSONA.every((campo) => p[campo].trim() === '');
}

const tieneDomicilio = (x: Pick<PersonaForm, (typeof CAMPOS_DOMICILIO)[number]>): boolean => CAMPOS_DOMICILIO.some((campo) => x[campo].trim() !== '');

/**
 * Domicilio en el otro sentido (xrepo-131 F10): si el alumno no tiene domicilio y alguien de «Vive con» sí, el alumno toma el
 * de la primera de esas personas (padre, madre, apoderado). Con domicilio del alumno no hace nada: ahí manda el del alumno
 * (`sincronizarDomicilio`). Se aplica al marcar «Vive con» o abrir una ficha; no al editar, para que se pueda vaciar el
 * domicilio del alumno sin que reaparezca. Devuelve el mismo objeto si no hay nada que cambiar.
 */
export function adoptarDomicilioDeFamiliar(f: FichaForm): FichaForm {
	if (tieneDomicilio(f)) return f;
	for (const bloque of bloquesConDomicilioDelAlumno(f)) {
		const persona = f[bloque];
		if (!tieneDomicilio(persona)) continue;
		const copia = { ...f };
		for (const campo of CAMPOS_DOMICILIO) copia[campo] = persona[campo];
		return copia;
	}
	return f;
}

/**
 * El alumno y la persona con quien vive tienen el mismo domicilio (INV-PG34): copia dirección, departamento, provincia,
 * distrito y ubigeo del alumno a todas esas personas. El domicilio del alumno es la única fuente; la persona con quien **no** vive
 * conserva el suyo. Devuelve el mismo objeto si no hay nada que cambiar (para no disparar cambios en cadena).
 */
export function sincronizarDomicilio(f: FichaForm): FichaForm {
	const bloques = bloquesConDomicilioDelAlumno(f);
	let cambio = false;
	const personas: Partial<Pick<FichaForm, BloquePersona>> = {};
	for (const bloque of bloques) {
		const persona = f[bloque];
		// Una persona sin ningún dato no se «activa» por heredar el domicilio: así se puede registrar «vive con» y completar
		// sus datos después sin que guardar exija nombres. En cuanto escribe algo, el efecto copia el domicilio.
		if (estaVacia(persona)) continue;
		if (CAMPOS_DOMICILIO.every((campo) => persona[campo] === f[campo])) continue;
		const copia = { ...persona };
		for (const campo of CAMPOS_DOMICILIO) copia[campo] = f[campo];
		personas[bloque] = copia;
		cambio = true;
	}
	return cambio ? { ...f, ...personas } : f;
}

/**
 * Deja la familia coherente tras activar o desactivar a alguien: un «Vive con» o un responsable que apunta a un familiar
 * inactivo se quita de su conjunto (no se adivina otro). Los datos del familiar desactivado se conservan en pantalla por si
 * lo reactiva, pero no viajan al servidor. Devuelve el mismo objeto si no hay nada que cambiar.
 */
export function ajustarFamilia(f: FichaForm): FichaForm {
	const viveConRoles = viveConActivos(f);
	const responsableRoles = responsablesActivos(f);
	const igual = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((x, i) => x === b[i]);
	const ajustada = igual(viveConRoles, f.viveConRoles) && igual(responsableRoles, f.responsableRoles) ? f : { ...f, viveConRoles, responsableRoles };
	return sincronizarDomicilio(adoptarDomicilioDeFamiliar(ajustada));
}

/** «Cuenta con»: activa o desactiva a un familiar. */
export function fijarFamiliar(f: FichaForm, bloque: BloquePersona, activo: boolean): FichaForm {
	if (f.familiaresActivos[bloque] === activo) return f;
	return ajustarFamilia({ ...f, familiaresActivos: { ...f.familiaresActivos, [bloque]: activo } });
}

/** «Vive con»: marca o desmarca un rol. Un rol cuyo familiar no está activo no se acepta (sí se puede desmarcar). */
export function alternarViveCon(f: FichaForm, rol: FichaRolFamiliar): FichaForm {
	if (!f.viveConRoles.includes(rol) && !f.familiaresActivos[BLOQUE_DE_ROL[rol]]) return f;
	return sincronizarDomicilio(adoptarDomicilioDeFamiliar({ ...f, viveConRoles: alternarRol(f.viveConRoles, rol) }));
}

/** Responsable económico: marca o desmarca un rol. Solo entre los familiares activos (sí se puede desmarcar). */
export function alternarResponsable(f: FichaForm, rol: FichaRolFamiliar): FichaForm {
	if (!f.responsableRoles.includes(rol) && !f.familiaresActivos[BLOQUE_DE_ROL[rol]]) return f;
	return { ...f, responsableRoles: alternarRol(f.responsableRoles, rol) };
}
// #endregion
