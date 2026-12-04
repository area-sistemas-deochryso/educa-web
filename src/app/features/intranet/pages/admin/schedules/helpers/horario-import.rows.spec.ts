// Tests de importación de horarios por nombre (salón/curso) y de la plantilla descargable.
import { describe, expect, it } from 'vitest';
import * as ExcelJS from 'exceljs';

import { ExcelService } from '@core/services';

import type { CursoOption } from '../models/curso.interface';
import type { SalonOption } from '../models/salon.interface';
import { parseHora } from './horario-import.config';
import { resolveCurso, resolveSalon } from './horario-import.resolve';
import { buildImportRows } from './horario-import.rows';
import { buildHorarioTemplate } from './horario-import.template';

const ANIO = new Date().getFullYear();

function salon(value: number, grado: string, seccion: string, sede: string, gradoId: number, anio = ANIO): SalonOption {
	return {
		value,
		label: `${grado} ${seccion} - ${sede}`,
		gradoId,
		grado,
		gradoOrden: gradoId,
		seccion,
		sede,
		anio,
		totalEstudiantes: 0,
		tutorNombre: null,
	};
}

function curso(value: number, label: string, gradoIds: number[]): CursoOption {
	return { value, label, grados: [], gradoIds, niveles: [] };
}

const salones = [
	salon(10, '2DO SECUNDARIA', 'A', 'Sede Principal', 8),
	salon(11, '2DO SECUNDARIA', 'A', 'Sede Norte', 8),
	salon(12, '3RO SECUNDARIA', 'B', 'Sede Principal', 9),
	salon(13, '3RO SECUNDARIA', 'B', 'Sede Principal', 9, ANIO + 1),
	salon(14, '4TO SECUNDARIA', 'A', 'Sede Principal', 9, ANIO + 1),
];
const cursos = [
	curso(100, 'Matemática I', [8]),
	curso(101, 'Matemática II', [9]),
	curso(102, 'Comunicación', [8, 9]),
];

const row = (extra: Record<string, unknown> = {}) => ({
	Dia: 'Lunes',
	HoraInicio: '08:00',
	HoraFin: '09:00',
	Salon: '3RO SECUNDARIA B',
	Curso: 'Comunicación',
	...extra,
});

describe('resolveSalon', () => {
	it('usa un número como ID', () => {
		expect(resolveSalon(10, salones)).toMatchObject({ id: 10, label: `${salones[0].label} - ${ANIO}`, error: null });
		expect(resolveSalon('999', salones)).toMatchObject({ id: 999, option: null, error: null });
	});

	it('resuelve el nombre completo, sin distinguir tildes, mayúsculas ni espacios', () => {
		expect(resolveSalon('2do  secundaria a - sede norte', salones).id).toBe(11);
	});

	it('resuelve el nombre corto cuando es único', () => {
		expect(resolveSalon('3ro Secundaria B', salones).id).toBe(12);
	});

	it('marca ambiguo un nombre corto repetido entre sedes, con los candidatos', () => {
		const result = resolveSalon('2DO SECUNDARIA A', salones);
		expect(result.id).toBeNull();
		expect(result.error).toContain('Sede Principal');
		expect(result.error).toContain('Sede Norte');
	});

	it('sin año toma el actual; con año, el indicado', () => {
		expect(resolveSalon('3RO SECUNDARIA B - Sede Principal', salones).id).toBe(12);
		expect(resolveSalon(`3RO SECUNDARIA B - Sede Principal - ${ANIO + 1}`, salones).id).toBe(13);
		expect(resolveSalon(`3ro secundaria b - ${ANIO + 1}`, salones).id).toBe(13);
	});

	it('un salón que solo existe en otro año exige escribirlo', () => {
		expect(resolveSalon('4TO SECUNDARIA A', salones).error).toBe(
			`Salón "4TO SECUNDARIA A" no existe en ${ANIO}; escribe el año: 4TO SECUNDARIA A - Sede Principal - ${ANIO + 1}`,
		);
	});

	it('rechaza un nombre inexistente o vacío', () => {
		expect(resolveSalon('2DO SEC A', salones).error).toBe('Salón "2DO SEC A" no existe');
		expect(resolveSalon('', salones).error).toBe('Falta el salón');
	});
});

describe('resolveCurso', () => {
	it('resuelve el nombre sin tildes ni mayúsculas', () => {
		expect(resolveCurso('comunicacion', cursos, null).id).toBe(102);
	});

	it('no acepta un nombre parcial: lista los candidatos', () => {
		expect(resolveCurso('Matemática', cursos, null)).toMatchObject({
			id: null,
			error: '"Matemática" coincide con: Matemática I, Matemática II',
		});
	});

	it('desempata cursos homónimos por el grado del salón', () => {
		const homonimos = [curso(1, 'Arte', [8]), curso(2, 'Arte', [9])];
		expect(resolveCurso('Arte', homonimos, 9).id).toBe(2);
		expect(resolveCurso('Arte', homonimos, null).error).toContain('usa su ID');
	});
});

describe('buildImportRows', () => {
	it('produce los IDs y los nombres resueltos', () => {
		const [result] = buildImportRows([row()], salones, cursos);
		expect(result).toMatchObject({
			fila: 2,
			salonId: 12,
			cursoId: 102,
			salonLabel: `3RO SECUNDARIA B - Sede Principal - ${ANIO}`,
			cursoLabel: 'Comunicación',
			valido: true,
		});
	});

	it('invalida un curso que no corresponde al grado del salón, también por ID', () => {
		const rows = buildImportRows([row({ Curso: 'Matemática I' }), row({ Salon: 12, Curso: 100 })], salones, cursos);
		for (const r of rows) {
			expect(r.valido).toBe(false);
			expect(r.error).toContain('no corresponde al grado');
		}
	});

	it('invalida sábado y domingo: la grilla no los muestra', () => {
		for (const dia of ['Sábado', 7]) {
			const [result] = buildImportRows([row({ Dia: dia })], salones, cursos);
			expect(result.error).toBe('Solo se admiten días de lunes a viernes');
		}
	});

	it('invalida una hora que no es HH:mm', () => {
		const [result] = buildImportRows([row({ HoraFin: '9' })], salones, cursos);
		expect(result.error).toContain('formato');
	});

	it('mantiene la compatibilidad con los headers SalonId/CursoId numéricos', () => {
		const data = [{ Dia: 1, HoraInicio: '08:00', HoraFin: '09:00', SalonId: 12, CursoId: 101 }];
		expect(buildImportRows(data, salones, cursos)[0]).toMatchObject({ salonId: 12, cursoId: 101, valido: true });
	});
});

describe('parseHora — celdas de hora de Excel', () => {
	it('convierte la fracción de día', () => {
		expect(parseHora(8 / 24)).toBe('08:00');
		expect(parseHora(9.5 / 24)).toBe('09:30');
	});
});

describe('plantilla de horarios', () => {
	const service = new ExcelService();

	it('trae hojas, ejemplo, desplegables y horas en formato texto', async () => {
		const buffer = await service.buildWorkbook(buildHorarioTemplate(salones, cursos));
		const workbook = new ExcelJS.Workbook();
		await workbook.xlsx.load(buffer);

		expect(workbook.worksheets.map((s) => s.name)).toEqual(['Horarios', 'Referencia']);
		const sheet = workbook.worksheets[0];
		expect((sheet.getRow(1).values as unknown[]).slice(1)).toEqual(['Dia', 'HoraInicio', 'HoraFin', 'Salon', 'Curso']);
		expect(sheet.getCell('D2').dataValidation).toMatchObject({ type: 'list', formulae: ['Referencia!$A$2:$A$6'] });
		expect(sheet.getCell('E201').dataValidation).toMatchObject({ formulae: ['Referencia!$B$2:$B$4'] });
		expect(sheet.getCell('A2').dataValidation).toMatchObject({ formulae: ['Referencia!$C$2:$C$6'] });
		expect(sheet.getColumn(2).numFmt).toBe('@');
	});

	it('se reimporta sin editar: la fila de ejemplo es válida', async () => {
		const buffer = await service.buildWorkbook(buildHorarioTemplate(salones, cursos));
		const [horarios] = await service.parseXlsx(buffer);
		const rows = buildImportRows(horarios.data, salones, cursos);

		expect(rows).toHaveLength(1);
		expect(rows[0]).toMatchObject({ diaSemana: 1, horaInicio: '08:00', horaFin: '09:00', valido: true });
	});
});
