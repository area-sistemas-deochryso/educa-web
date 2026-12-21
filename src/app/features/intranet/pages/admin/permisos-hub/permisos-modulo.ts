// #region Imports
import { capitalize } from '@core/helpers';
// #endregion

// #region Tipos
export interface ModuloGroup<T> {
	/** Clave de comparación: sin tildes, minúsculas. */
	key: string;
	/** Etiqueta canónica (con tilde) para mostrar. */
	label: string;
	items: T[];
}
// #endregion

// #region Normalización
/** Etiquetas canónicas con tilde para módulos cuya variante sin tilde existe en datos. */
const CANONICAL_LABELS: Readonly<Record<string, string>> = {
	academico: 'Académico',
	administracion: 'Administración',
	comunicacion: 'Comunicación',
	evaluacion: 'Evaluación',
};

/** Clave de agrupación: «Academico», «académico» y «ACADÉMICO» dan la misma. */
export function moduloKey(raw: string): string {
	return (raw ?? '')
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.trim()
		.toLowerCase();
}

/** Etiqueta canónica de un nombre de módulo (con tilde si se conoce, si no capitalizada). */
export function moduloLabel(raw: string): string {
	const key = moduloKey(raw);
	return CANONICAL_LABELS[key] ?? capitalize((raw ?? '').trim().toLowerCase());
}

/** Agrupa por módulo normalizado, ordenado por etiqueta. Un único conteo para todas las pantallas. */
export function groupByModulo<T extends { modulo: string }>(items: readonly T[]): ModuloGroup<T>[] {
	const groups = new Map<string, ModuloGroup<T>>();
	for (const item of items) {
		const key = moduloKey(item.modulo);
		const group = groups.get(key) ?? { key, label: moduloLabel(item.modulo), items: [] };
		group.items.push(item);
		groups.set(key, group);
	}
	return [...groups.values()].sort((a, b) => a.label.localeCompare(b.label));
}
// #endregion
