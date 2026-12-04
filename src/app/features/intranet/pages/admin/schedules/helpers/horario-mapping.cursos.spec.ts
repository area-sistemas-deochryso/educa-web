import { describe, expect, it } from 'vitest';
import { cursosSinGrado, filterCursosByGrado, filterCursosByNombre, groupCursosForGrado, mapCursoToOption } from './horario-mapping.utils';
import type { CursoListaDto } from '../models/curso.interface';

const curso = (id: number, nombre: string, grados: { id: number; nombre: string }[]): CursoListaDto => ({
	id,
	nombre,
	estado: true,
	usuarioReg: null,
	fechaReg: null,
	usuarioMod: null,
	fechaMod: null,
	grados,
});

const TERCERO_SEC = { id: 9, nombre: 'SECUNDARIA 3er Grado' };
const CUARTO_SEC = { id: 10, nombre: 'SECUNDARIA 4to Grado' };

const opciones = [
	curso(1, 'Matemática II', [TERCERO_SEC]),
	curso(2, 'Matemática I', [CUARTO_SEC]),
	curso(3, 'Inglés', [TERCERO_SEC, CUARTO_SEC]),
	curso(4, 'Arte', []),
].map(mapCursoToOption);

describe('selector de cursos — filtro por grado del salón (brief 1006, B4)', () => {
	it('mapCursoToOption conserva los ids de grado', () => {
		expect(opciones[2].gradoIds).toEqual([9, 10]);
	});

	it('con grado, muestra solo los cursos vinculados a ese grado', () => {
		expect(filterCursosByGrado(opciones, TERCERO_SEC.id).map((c) => c.label)).toEqual(['Matemática II', 'Inglés']);
	});

	it('sin grado (salón no elegido) muestra todos', () => {
		expect(filterCursosByGrado(opciones, null)).toHaveLength(4);
	});

	it('un curso de varios niveles aparece solo en el tab del nivel del salón', () => {
		const PRIMERO_PRI = { id: 3, nombre: 'PRIMARIA 1er Grado' };
		const multinivel = mapCursoToOption(curso(5, 'Computación', [PRIMERO_PRI, TERCERO_SEC]));

		const porNivel = groupCursosForGrado([...opciones, multinivel], TERCERO_SEC.id, 'Secundaria');

		expect(porNivel.primaria).toEqual([]);
		expect(porNivel.inicial).toEqual([]);
		expect(porNivel.secundaria.map((c) => c.label)).toEqual(['Matemática II', 'Inglés', 'Computación']);
	});

	it('sin nivel detectable agrupa por los niveles de cada curso', () => {
		const porNivel = groupCursosForGrado(opciones, TERCERO_SEC.id, null);
		expect(porNivel.secundaria.map((c) => c.label)).toEqual(['Matemática II', 'Inglés']);
	});
});

describe('selector de cursos — cursos sin grado (B3)', () => {
	it('lista los cursos sin ningún grado vinculado', () => {
		expect(cursosSinGrado(opciones).map((c) => c.label)).toEqual(['Arte']);
	});
});

describe('selector de cursos — buscador (brief 1006, C5)', () => {
	it('encuentra sin distinguir mayúsculas ni tildes', () => {
		expect(filterCursosByNombre(opciones, 'MATEMATICA').map((c) => c.label)).toEqual(['Matemática II', 'Matemática I']);
		expect(filterCursosByNombre(opciones, 'ingles').map((c) => c.label)).toEqual(['Inglés']);
	});

	it('un término vacío o de espacios devuelve todos', () => {
		expect(filterCursosByNombre(opciones, '   ')).toHaveLength(4);
	});

	it('sin coincidencias devuelve una lista vacía', () => {
		expect(filterCursosByNombre(opciones, 'química')).toEqual([]);
	});
});
