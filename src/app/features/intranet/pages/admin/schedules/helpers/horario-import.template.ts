import type { ExcelWorkbookConfig } from '@core/services';

import { DIAS_SEMANA } from '../models/horario.interface';
import type { CursoOption } from '../models/curso.interface';
import type { SalonOption } from '../models/salon.interface';
import { salonImportName } from './horario-import.resolve';

const REFERENCE_SHEET = 'Referencia';

/** Rango absoluto de una columna de la hoja de referencia, desde la fila 2. */
function referenceRange(column: string, count: number): string {
	return `${REFERENCE_SHEET}!$${column}$2:$${column}$${count + 1}`;
}

/**
 * Plantilla de importación: hoja «Horarios» (primera, la que se lee) con desplegables
 * alimentados por la hoja «Referencia» de salones, cursos y días válidos.
 */
export function buildHorarioTemplate(
	salones: readonly SalonOption[],
	cursos: readonly CursoOption[],
): ExcelWorkbookConfig {
	const salonNames = salones.map(salonImportName).sort((a, b) => a.localeCompare(b, 'es'));
	const cursoNames = [...new Set(cursos.map((c) => c.label))].sort((a, b) => a.localeCompare(b, 'es'));
	const dias = DIAS_SEMANA.map((d) => d.label);

	// El ejemplo debe ser importable (curso del grado del salón) y, si se puede, del año actual.
	const conCurso = salones.filter((s) => cursos.some((c) => c.gradoIds.includes(s.gradoId)));
	const salon = conCurso.find((s) => s.anio === new Date().getFullYear()) ?? conCurso[0];
	const curso = salon && cursos.find((c) => c.gradoIds.includes(salon.gradoId));

	const rowCount = Math.max(salonNames.length, cursoNames.length, dias.length);

	return {
		fileName: 'plantilla-horarios.xlsx',
		sheets: [
			{
				sheetName: 'Horarios',
				columns: [
					{ header: 'Dia', key: 'dia', width: 14 },
					{ header: 'HoraInicio', key: 'horaInicio', width: 14 },
					{ header: 'HoraFin', key: 'horaFin', width: 14 },
					{ header: 'Salon', key: 'salon', width: 44 },
					{ header: 'Curso', key: 'curso', width: 32 },
				],
				data: [
					{
						dia: dias[0],
						horaInicio: '08:00',
						horaFin: '09:00',
						salon: salon ? salonImportName(salon) : '',
						curso: curso?.label ?? '',
					},
				],
				textColumns: ['horaInicio', 'horaFin'],
				listValidations: [
					{ columnKey: 'dia', range: referenceRange('C', dias.length) },
					{ columnKey: 'salon', range: referenceRange('A', salonNames.length) },
					{ columnKey: 'curso', range: referenceRange('B', cursoNames.length) },
				],
			},
			{
				sheetName: REFERENCE_SHEET,
				columns: [
					{ header: 'Salones', key: 'salon', width: 44 },
					{ header: 'Cursos', key: 'curso', width: 32 },
					{ header: 'Dias', key: 'dia', width: 14 },
				],
				data: Array.from({ length: rowCount }, (_, i) => ({
					salon: salonNames[i] ?? '',
					curso: cursoNames[i] ?? '',
					dia: dias[i] ?? '',
				})),
			},
		],
	};
}
