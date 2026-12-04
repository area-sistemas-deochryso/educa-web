import { describe, expect, it } from 'vitest';
import { cursosSinGrado, filterCursosByGrado, mapCursoToOption } from './horario-mapping.utils';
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
});

describe('selector de cursos — cursos sin grado (B3)', () => {
	it('lista los cursos sin ningún grado vinculado', () => {
		expect(cursosSinGrado(opciones).map((c) => c.label)).toEqual(['Arte']);
	});
});
