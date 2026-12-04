import { determinarNiveles, type NivelEducativo } from '@core/helpers';
import { formatFullName } from '@shared/pipes';
import type { CursoListaDto, CursoOption, CursosPorNivel } from '../models/curso.interface';
import type { ProfesorListDto, ProfesorOption } from '../models/profesor.interface';
import type { SalonListDto, SalonOption } from '../models/salon.interface';

/** Convierte un SalonListDto a SalonOption para dropdown. */
export function mapSalonToOption(salon: SalonListDto): SalonOption {
	return {
		value: salon.salonId,
		label: salon.nombreSalon,
		gradoId: salon.gradoId,
		grado: salon.grado,
		gradoOrden: salon.gradoOrden,
		seccion: salon.seccion,
		sede: salon.sede,
		anio: salon.anio,
		totalEstudiantes: salon.totalEstudiantes,
		tutorNombre: salon.tutorNombre,
	};
}

/** Convierte un array de SalonListDto a SalonOption[]. */
export function mapSalonesToOptions(salones: SalonListDto[]): SalonOption[] {
	return salones.map(mapSalonToOption);
}

/** Convierte un CursoListaDto a CursoOption con niveles derivados. */
export function mapCursoToOption(curso: CursoListaDto): CursoOption {
	const grados = curso.grados.map((g) => g.nombre);
	const niveles = determinarNiveles(grados);

	return {
		value: curso.id,
		label: curso.nombre,
		grados,
		gradoIds: curso.grados.map((g) => g.id),
		niveles,
	};
}

/** Convierte un array de CursoListaDto a CursoOption[]. */
export function mapCursosToOptions(cursos: CursoListaDto[]): CursoOption[] {
	return cursos.map(mapCursoToOption);
}

/** Agrupa cursos por nivel educativo. */
export function groupCursosByNivel(cursos: CursoOption[]): CursosPorNivel {
	return {
		inicial: cursos.filter((c) => c.niveles.includes('Inicial')),
		primaria: cursos.filter((c) => c.niveles.includes('Primaria')),
		secundaria: cursos.filter((c) => c.niveles.includes('Secundaria')),
	};
}

/** Cursos vinculados (CursoGrado) al grado dado. Sin grado (`null`) devuelve todos. */
export function filterCursosByGrado(cursos: CursoOption[], gradoId: number | null): CursoOption[] {
	if (gradoId === null) return cursos;
	return cursos.filter((c) => c.gradoIds.includes(gradoId));
}

/** Minúsculas y sin tildes: «matematica» encuentra «Matemática». */
export function foldForSearch(text: string): string {
	return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/** Cursos cuyo nombre contiene el término (sin distinguir mayúsculas ni tildes). Término vacío devuelve todos. */
export function filterCursosByNombre(cursos: CursoOption[], term: string): CursoOption[] {
	const needle = foldForSearch(term);
	if (!needle) return cursos;
	return cursos.filter((c) => foldForSearch(c.label).includes(needle));
}

const NIVEL_KEYS: Record<NivelEducativo, keyof CursosPorNivel> = {
	Inicial: 'inicial',
	Primaria: 'primaria',
	Secundaria: 'secundaria',
};

/** Tab del selector que corresponde a un nivel educativo. */
export function nivelKey(nivel: NivelEducativo): keyof CursosPorNivel {
	return NIVEL_KEYS[nivel];
}

/**
 * Cursos del grado de un salón, agrupados solo bajo el nivel de ese salón.
 * Un curso vinculado a ese grado puede estar vinculado también a grados de otros
 * niveles (ej. «Arte» de Inicial a Secundaria); agruparlo por sus propios niveles
 * lo repetiría en tabs que no aplican al salón. Sin nivel conocido, agrupa normal.
 */
export function groupCursosForGrado(
	cursos: CursoOption[],
	gradoId: number,
	nivel: NivelEducativo | null,
): CursosPorNivel {
	const delGrado = filterCursosByGrado(cursos, gradoId);
	if (nivel === null) return groupCursosByNivel(delGrado);
	return { inicial: [], primaria: [], secundaria: [], [nivelKey(nivel)]: delGrado };
}

/**
 * Cursos sin ningún grado vinculado: no caen en ningún nivel, así que el selector
 * no los puede mostrar. Se listan aparte para avisar por qué faltan.
 */
export function cursosSinGrado(cursos: CursoOption[]): CursoOption[] {
	return cursos.filter((c) => c.gradoIds.length === 0);
}

/** Convierte un ProfesorListDto a ProfesorOption para dropdown. */
export function mapProfesorToOption(profesor: ProfesorListDto): ProfesorOption {
	return {
		value: profesor.id,
		label: formatFullName(profesor.apellidos, profesor.nombre) + (profesor.habilitadoParaCurso === false ? ' (no habilitado)' : ''),
		dni: profesor.dni,
		...(profesor.habilitadoParaCurso === false ? { requiereHabilitacion: true } : {}),
	};
}

/** Convierte un array de ProfesorListDto a ProfesorOption[]. */
export function mapProfesToOptions(profesores: ProfesorListDto[]): ProfesorOption[] {
	return profesores.map(mapProfesorToOption);
}
