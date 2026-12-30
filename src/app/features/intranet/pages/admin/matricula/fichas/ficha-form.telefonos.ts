// #region Imports
import { bloquesDeRoles, responsablesActivos, viveConActivos } from './ficha-form.familia';
import type { BloquePersona, FichaForm } from './ficha-form.model';
// #endregion

// #region Tipos
/** Campos del alumno que se sugieren desde la familia. */
export const CAMPOS_LIGADOS = ['telefono', 'telefonoEmergencia', 'preguntarPor'] as const;
export type CampoLigado = (typeof CAMPOS_LIGADOS)[number];

/** A quién está ligado un campo, tal como se muestra («Mismo número que la madre»). */
export type VinculoPersona = 'Madre' | 'Padre' | 'Apoderado';

const VINCULO_DE_BLOQUE: Readonly<Record<BloquePersona, VinculoPersona>> = {
	padre: 'Padre',
	madre: 'Madre',
	apoderado: 'Apoderado',
};

/** Lo que la familia sugiere hoy para un campo: el valor y de quién viene (`null` = nada que sugerir). */
export interface Sugerencia {
	valor: string;
	origen: BloquePersona | null;
}

/**
 * Memoria de qué se sugirió y qué escribió la persona, por campo.
 * - `aplicado`: último valor que se escribió automáticamente (`null` = nunca se escribió nada).
 * - `manual`: la persona ya editó el campo a mano; no se vuelve a tocar.
 * - `fuente`: última sugerencia vista; solo cuando cambia se rellena (así una ficha guardada no se pisa al abrirla).
 */
export interface EstadoLigado {
	aplicado: Readonly<Record<CampoLigado, string | null>>;
	manual: Readonly<Record<CampoLigado, boolean>>;
	fuente: Readonly<Record<CampoLigado, string>>;
}
// #endregion

// #region Sugerencias
const telefonoDe = (f: FichaForm, bloque: BloquePersona): string => f[bloque].telefono.trim();

/** La primera persona (en el orden dado) con teléfono; si ninguna tiene, la primera. `null` si no hay personas. */
function primeraConTelefono(f: FichaForm, bloques: readonly BloquePersona[]): BloquePersona | null {
	return bloques.find((b) => telefonoDe(f, b) !== '') ?? bloques[0] ?? null;
}

/**
 * Persona de la que se toma el teléfono del alumno: la primera de «Vive con» que tenga teléfono (padre, madre,
 * apoderado). `null` si no se marcó a nadie o esos familiares ya no están activos.
 */
export function origenTelefonoAlumno(f: FichaForm): BloquePersona | null {
	return primeraConTelefono(f, bloquesDeRoles(viveConActivos(f)));
}

/**
 * Persona de la que se toman el teléfono de emergencia y «Preguntar por»: el primer responsable económico que tenga
 * teléfono (padre, madre, apoderado). `null` si no hay ninguno activo.
 */
export function origenResponsable(f: FichaForm): BloquePersona | null {
	return primeraConTelefono(f, bloquesDeRoles(responsablesActivos(f)));
}

/** Texto de un familiar para «Preguntar por»: «Papá», «Mamá» o el parentesco del apoderado («Apoderado» si no se escribió). */
export function etiquetaPreguntarPor(f: FichaForm, bloque: BloquePersona): string {
	if (bloque === 'padre') return 'Papá';
	if (bloque === 'madre') return 'Mamá';
	return f.apoderadoParentesco.trim() || 'Apoderado';
}

/** «Papá», «Papá y Mamá», «Papá, Mamá y Tía»: todos los responsables económicos activos. */
export function textoPreguntarPor(f: FichaForm): string {
	const nombres = bloquesDeRoles(responsablesActivos(f)).map((b) => etiquetaPreguntarPor(f, b));
	if (nombres.length <= 1) return nombres[0] ?? '';
	return `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`;
}

/** Lo que la familia sugiere hoy para cada campo ligado. */
export function sugerencias(f: FichaForm): Readonly<Record<CampoLigado, Sugerencia>> {
	const vive = origenTelefonoAlumno(f);
	const responsable = origenResponsable(f);
	return {
		telefono: { valor: vive ? telefonoDe(f, vive) : '', origen: vive },
		telefonoEmergencia: { valor: responsable ? telefonoDe(f, responsable) : '', origen: responsable },
		preguntarPor: { valor: textoPreguntarPor(f), origen: responsable },
	};
}
// #endregion

// #region Estado y aplicación
const porCampo = <T>(valor: (campo: CampoLigado) => T): Readonly<Record<CampoLigado, T>> => ({
	telefono: valor('telefono'),
	telefonoEmergencia: valor('telefonoEmergencia'),
	preguntarPor: valor('preguntarPor'),
});

/** Ficha nueva: nada aplicado, nada editado. La primera sugerencia no vacía rellena. */
export function estadoLigadoInicial(): EstadoLigado {
	return { aplicado: porCampo(() => null), manual: porCampo(() => false), fuente: porCampo(() => '') };
}

/**
 * Estado al abrir una ficha guardada: no se escribe nada. Un campo que ya coincide con la sugerencia sigue a la familia;
 * uno con otro valor se considera editado a mano; uno vacío espera a que cambie la sugerencia.
 */
export function estadoLigadoDeFichaGuardada(f: FichaForm): EstadoLigado {
	const sug = sugerencias(f);
	return {
		aplicado: porCampo((c) => (f[c].trim() !== '' && f[c].trim() === sug[c].valor ? f[c] : null)),
		manual: porCampo((c) => f[c].trim() !== '' && f[c].trim() !== sug[c].valor),
		fuente: porCampo((c) => sug[c].valor),
	};
}

/**
 * Pone al día los campos ligados. Por campo:
 * 1. Si ya se editó a mano, no se toca.
 * 2. Si el valor actual no es el último que se escribió solo (la persona escribió, cambió o vació el campo), se marca
 *    como editado a mano y no se toca.
 * 3. Si la sugerencia cambió, el campo la sigue (también cuando queda vacía).
 * Devuelve los mismos objetos si no hay nada que cambiar, para no disparar cambios en cadena.
 */
export function aplicarSugerencias(f: FichaForm, estado: EstadoLigado): { ficha: FichaForm; estado: EstadoLigado } {
	const sug = sugerencias(f);
	const valores: Partial<Record<CampoLigado, string>> = {};
	const aplicado = { ...estado.aplicado };
	const manual = { ...estado.manual };
	const fuente = { ...estado.fuente };
	let cambioEstado = false;

	for (const campo of CAMPOS_LIGADOS) {
		const actual = f[campo];
		const nueva = sug[campo].valor;
		if (fuente[campo] !== nueva) {
			fuente[campo] = nueva;
			cambioEstado = true;
		}
		if (manual[campo]) continue;
		if (actual !== (aplicado[campo] ?? '')) {
			manual[campo] = true;
			cambioEstado = true;
			continue;
		}
		if (nueva !== actual && nueva !== estado.fuente[campo]) {
			valores[campo] = nueva;
			aplicado[campo] = nueva;
			cambioEstado = true;
		}
	}

	if (!cambioEstado) return { ficha: f, estado };
	const hayValores = Object.keys(valores).length > 0;
	return { ficha: hayValores ? { ...f, ...valores } : f, estado: { aplicado, manual, fuente } };
}

/**
 * De quién viene el valor actual de cada campo: solo si el campo muestra lo que la familia sugiere y no se editó a mano.
 * La pantalla lo usa para «Mismo número que la madre».
 */
export function vinculosDe(f: FichaForm, estado: EstadoLigado): Readonly<Record<CampoLigado, VinculoPersona | null>> {
	const sug = sugerencias(f);
	return porCampo((campo) => {
		const { valor, origen } = sug[campo];
		if (origen === null || estado.manual[campo] || valor === '' || f[campo] !== valor) return null;
		return VINCULO_DE_BLOQUE[origen];
	});
}
// #endregion
