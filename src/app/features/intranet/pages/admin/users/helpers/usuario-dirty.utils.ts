import type { ActualizarUsuarioRequest, CrearUsuarioRequest } from '../models';

type UsuarioFormData = Partial<CrearUsuarioRequest & ActualizarUsuarioRequest>;

/** Derivados de otros campos (`grado`/`seccion` salen del salón) o de control: no cuentan como edición. */
const IGNORED_ALWAYS: ReadonlySet<string> = new Set(['grado', 'seccion', 'confirmarDuplicado']);
/** En un alta, lo que el formulario rellena solo (sede única, contraseña generada, rol de la pestaña) no es trabajo del usuario. */
const IGNORED_ON_NEW: ReadonlySet<string> = new Set(['rol', 'sedeId', 'contrasena', 'estado']);

function normalize(value: unknown): string | null {
	if (value === undefined || value === null || value === '') return null;
	if (Array.isArray(value)) {
		if (value.length === 0) return null;
		const sorted = [...value].sort((a, b) => Number(a?.salonId ?? 0) - Number(b?.salonId ?? 0));
		return JSON.stringify(sorted);
	}
	return typeof value === 'string' ? value : JSON.stringify(value);
}

/**
 * ¿El formulario del panel tiene cambios respecto a la foto cargada (edición) o a un alta vacía?
 * Compara por valor normalizado: `undefined`, `null` y `''` son lo mismo, y el orden de `salones` no importa.
 */
export function isUsuarioFormDirty(
	baseline: UsuarioFormData,
	current: UsuarioFormData,
	isEditing: boolean,
): boolean {
	const keys = new Set([...Object.keys(baseline), ...Object.keys(current)]);
	for (const key of keys) {
		if (IGNORED_ALWAYS.has(key)) continue;
		if (!isEditing && IGNORED_ON_NEW.has(key)) continue;
		const a = normalize((baseline as Record<string, unknown>)[key]);
		const b = normalize((current as Record<string, unknown>)[key]);
		if (a !== b) return true;
	}
	return false;
}
