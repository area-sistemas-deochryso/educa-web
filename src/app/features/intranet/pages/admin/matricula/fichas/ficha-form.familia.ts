// #region Imports
import type { FichaResponsableRol, FichaViveConRol } from '@data/models';
import { CAMPOS_TEXTO_PERSONA, type BloquePersona, type FichaForm, type PersonaForm } from './ficha-form.model';
// #endregion

// #region Tipos
/** Responsable económico que ofrece el formulario: el rol legado `OTRO` ya no se elige (pasa a apoderado). */
export type ResponsableRolForm = Exclude<FichaResponsableRol, 'OTRO'>;

/** Orden en que se ofrecen las opciones de «Vive con». */
export const ORDEN_VIVE_CON: readonly FichaViveConRol[] = ['PADRE', 'MADRE', 'AMBOS', 'APODERADO'];
/** Orden en que se ofrecen las opciones de responsable económico. */
export const ORDEN_RESPONSABLE: readonly ResponsableRolForm[] = ['PADRE', 'MADRE', 'APODERADO'];

/** Domicilio que comparten el alumno y quien vive con él (INV-PG34). */
export const CAMPOS_DOMICILIO = ['domicilio', 'departamento', 'provincia', 'distrito', 'ubigeo'] as const;

const BLOQUE_DE_ROL: Readonly<Record<ResponsableRolForm, BloquePersona>> = {
	PADRE: 'padre',
	MADRE: 'madre',
	APODERADO: 'apoderado',
};
// #endregion

// #region Reglas puras (sin Angular)
/** Bloques de persona a los que apunta «Vive con» (`AMBOS` = padre y madre). */
export function bloquesDeViveCon(rol: FichaViveConRol): BloquePersona[] {
	return rol === 'AMBOS' ? ['padre', 'madre'] : [BLOQUE_DE_ROL[rol]];
}

/** «Vive con» solo vale si todos los familiares a los que apunta están activos; `AMBOS` exige padre y madre. */
export function viveConValido(f: FichaForm, rol: FichaViveConRol): boolean {
	return bloquesDeViveCon(rol).every((b) => f.familiaresActivos[b]);
}

/** Opciones de «Vive con» que se pueden elegir ahora: solo las que tienen a sus familiares activos. */
export function opcionesViveCon(f: FichaForm): FichaViveConRol[] {
	return ORDEN_VIVE_CON.filter((rol) => viveConValido(f, rol));
}

/** Opciones de responsable económico: solo entre los familiares activos. */
export function opcionesResponsable(f: FichaForm): ResponsableRolForm[] {
	return ORDEN_RESPONSABLE.filter((rol) => f.familiaresActivos[BLOQUE_DE_ROL[rol]]);
}

/** Familiares activos, en el orden del papel. */
export function bloquesActivos(f: FichaForm): BloquePersona[] {
	return (['padre', 'madre', 'apoderado'] as const).filter((b) => f.familiaresActivos[b]);
}

/** Bloques que comparten el domicilio del alumno: los de «Vive con» (activos). Vacío si no se eligió o ya no vale. */
export function bloquesConDomicilioDelAlumno(f: FichaForm): BloquePersona[] {
	return f.viveConRol !== null && viveConValido(f, f.viveConRol) ? bloquesDeViveCon(f.viveConRol) : [];
}

/** Una persona totalmente vacía (ni documento, ni nacimiento, ni texto alguno) no se «activa» por heredar el domicilio. */
function estaVacia(p: PersonaForm): boolean {
	return p.documentoNumero.trim() === '' && p.fechaNacimiento === null && CAMPOS_TEXTO_PERSONA.every((campo) => p[campo].trim() === '');
}

/**
 * El alumno y la persona con quien vive tienen el mismo domicilio (INV-PG34): copia dirección, departamento, provincia,
 * distrito y ubigeo del alumno a esas personas. El domicilio del alumno es la única fuente; la persona con quien **no** vive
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
 * inactivo se quita (la persona lo vuelve a elegir; no se adivina otro). Los datos del familiar desactivado se conservan
 * en pantalla por si lo reactiva, pero no viajan al servidor.
 */
export function ajustarFamilia(f: FichaForm): FichaForm {
	const viveConRol = f.viveConRol !== null && viveConValido(f, f.viveConRol) ? f.viveConRol : null;
	const responsableValido =
		f.responsableRol === null || (f.responsableRol !== 'OTRO' && f.familiaresActivos[BLOQUE_DE_ROL[f.responsableRol]]);
	const responsableRol = responsableValido ? f.responsableRol : null;
	return sincronizarDomicilio({ ...f, viveConRol, responsableRol });
}

/** «Cuenta con»: activa o desactiva a un familiar. */
export function fijarFamiliar(f: FichaForm, bloque: BloquePersona, activo: boolean): FichaForm {
	if (f.familiaresActivos[bloque] === activo) return f;
	return ajustarFamilia({ ...f, familiaresActivos: { ...f.familiaresActivos, [bloque]: activo } });
}

/** «Vive con»: elige uno (vuelve a tocarlo para quitarlo con `null`). Un rol sin sus familiares activos no se acepta. */
export function fijarViveCon(f: FichaForm, rol: FichaViveConRol | null): FichaForm {
	if (rol !== null && !viveConValido(f, rol)) return f;
	return sincronizarDomicilio({ ...f, viveConRol: rol });
}

/** Responsable económico: solo entre los familiares activos. */
export function fijarResponsable(f: FichaForm, rol: ResponsableRolForm | null): FichaForm {
	if (rol !== null && !f.familiaresActivos[BLOQUE_DE_ROL[rol]]) return f;
	return { ...f, responsableRol: rol };
}
// #endregion
