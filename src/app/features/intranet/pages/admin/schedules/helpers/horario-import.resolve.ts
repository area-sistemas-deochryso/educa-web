import type { CursoOption } from '../models/curso.interface';
import type { SalonOption } from '../models/salon.interface';
import { parseId } from './horario-import.config';
import { foldForSearch } from './horario-mapping.utils';

export interface ImportResolution<T> {
	id: number | null;
	/** Opción encontrada; `null` si hay error o si es un ID que no está entre las opciones cargadas. */
	option: T | null;
	label: string;
	error: string | null;
}

/** Nombre que identifica un salón sin ambigüedad entre años: «2DO SECUNDARIA A - Sede Principal - 2026». */
export function salonImportName(salon: SalonOption): string {
	return `${salon.label} - ${salon.anio}`;
}

/** Nombre corto del salón, sin sede: «2DO SECUNDARIA A». */
function salonShortName(salon: SalonOption): string {
	return `${salon.grado} ${salon.seccion}`;
}

function normalizeName(text: string): string {
	return foldForSearch(text).replace(/\s+/g, ' ');
}

function cellText(value: unknown): string {
	return value == null ? '' : String(value).trim();
}

function found<T extends { value: number; label: string }>(option: T): ImportResolution<T> {
	return { id: option.value, option, label: option.label, error: null };
}

function failed<T>(label: string, error: string): ImportResolution<T> {
	return { id: null, option: null, label, error };
}

function foundSalon(salon: SalonOption): ImportResolution<SalonOption> {
	return { ...found(salon), label: salonImportName(salon) };
}

/** Un número se toma como ID (compatibilidad con archivos anteriores). */
function byId<T extends { value: number; label: string }>(id: number, options: readonly T[]): ImportResolution<T> {
	const option = options.find((o) => o.value === id);
	return option ? found(option) : { id, option: null, label: `ID ${id}`, error: null };
}

/**
 * Resuelve la celda Salón: ID, nombre completo («… - Sede») o nombre corto (sin sede), con o sin año.
 * Sin año se busca solo en el año actual: las opciones mezclan años y el nombre se repite entre ellos.
 */
export function resolveSalon(
	value: unknown,
	salones: readonly SalonOption[],
	anioActual: number = new Date().getFullYear(),
): ImportResolution<SalonOption> {
	const text = cellText(value);
	if (!text) return failed('', 'Falta el salón');

	const id = parseId(text);
	if (id !== null) {
		const porId = byId(id, salones);
		return porId.option ? foundSalon(porId.option) : porId;
	}

	const needle = normalizeName(text);
	const named = (name: (s: SalonOption) => string) => salones.filter((s) => normalizeName(name(s)) === needle);
	const delAnio = (list: SalonOption[]) => list.filter((s) => s.anio === anioActual);

	const candidatos = [
		named(salonImportName),
		delAnio(named((s) => s.label)),
		named((s) => `${salonShortName(s)} - ${s.anio}`),
		delAnio(named(salonShortName)),
	];
	const matches = candidatos.find((list) => list.length > 0) ?? [];

	if (matches.length === 1) return foundSalon(matches[0]);
	if (matches.length > 1) {
		return failed(text, `Salón "${text}" coincide con: ${matches.map(salonImportName).join(', ')}`);
	}

	const otrosAnios = [...named((s) => s.label), ...named(salonShortName)];
	if (otrosAnios.length > 0) {
		const sugerencias = [...new Set(otrosAnios.map(salonImportName))].join(', ');
		return failed(text, `Salón "${text}" no existe en ${anioActual}; escribe el año: ${sugerencias}`);
	}
	return failed(text, `Salón "${text}" no existe`);
}

/**
 * Resuelve la celda Curso: ID o nombre. El grado del salón desempata cursos con el mismo nombre.
 * Un nombre parcial nunca se acepta: solo se usa para sugerir candidatos.
 */
export function resolveCurso(
	value: unknown,
	cursos: readonly CursoOption[],
	gradoId: number | null,
): ImportResolution<CursoOption> {
	const text = cellText(value);
	if (!text) return failed('', 'Falta el curso');

	const id = parseId(text);
	if (id !== null) return byId(id, cursos);

	const needle = normalizeName(text);
	let matches = cursos.filter((c) => normalizeName(c.label) === needle);
	if (matches.length > 1 && gradoId !== null) {
		const delGrado = matches.filter((c) => c.gradoIds.includes(gradoId));
		if (delGrado.length > 0) matches = delGrado;
	}

	if (matches.length === 1) return found(matches[0]);
	if (matches.length > 1) return failed(text, `Hay ${matches.length} cursos llamados "${text}"; usa su ID`);

	const parciales = cursos.filter((c) => normalizeName(c.label).includes(needle));
	if (parciales.length > 0) {
		return failed(text, `"${text}" coincide con: ${parciales.map((c) => c.label).join(', ')}`);
	}
	return failed(text, `Curso "${text}" no existe`);
}

/** El curso debe estar vinculado (CursoGrado) al grado del salón; el backend no lo valida al importar. */
export function validateCursoDelGrado(curso: CursoOption | null, salon: SalonOption | null): string | null {
	if (!curso || !salon || curso.gradoIds.includes(salon.gradoId)) return null;
	return `El curso "${curso.label}" no corresponde al grado del salón`;
}
