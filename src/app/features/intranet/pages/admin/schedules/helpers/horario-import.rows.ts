import { DIAS_SEMANA } from '../models/horario.interface';
import type { CursoOption } from '../models/curso.interface';
import type { SalonOption } from '../models/salon.interface';
import {
	type HorarioImportRow,
	type ImportarHorarioItem,
	findColumnKey,
	getDiaLabel,
	parseDiaSemana,
	parseHora,
	validateImportRowRango,
} from './horario-import.config';
import { resolveCurso, resolveSalon, validateCursoDelGrado } from './horario-import.resolve';

const HORA_FORMAT = /^\d{2}:\d{2}$/;

/** La grilla y el formulario solo manejan lunes a viernes: otro día se guardaría sin verse. */
function validateDia(dia: ImportarHorarioItem['diaSemana'] | null): string | null {
	if (!dia) return 'Día inválido';
	return DIAS_SEMANA.some((d) => d.value === dia) ? null : 'Solo se admiten días de lunes a viernes';
}

function validateHoras(horaInicio: string, horaFin: string): string | null {
	if (!horaInicio) return 'Falta la hora de inicio';
	if (!horaFin) return 'Falta la hora de fin';
	// El backend rechaza el lote completo si una sola hora no es HH:mm.
	if (!HORA_FORMAT.test(horaInicio) || !HORA_FORMAT.test(horaFin)) return 'Hora con formato inválido (HH:mm)';
	if (horaInicio >= horaFin) return 'Inicio >= Fin';
	return validateImportRowRango(horaInicio, horaFin);
}

/** Convierte las filas crudas de la hoja en filas de vista previa, con salón y curso resueltos a ID. */
export function buildImportRows(
	data: Record<string, unknown>[],
	salones: readonly SalonOption[],
	cursos: readonly CursoOption[],
): HorarioImportRow[] {
	if (data.length === 0) return [];

	const keys = Object.keys(data[0]);
	const diaKey = findColumnKey(keys, 'diaSemana');
	const inicioKey = findColumnKey(keys, 'horaInicio');
	const finKey = findColumnKey(keys, 'horaFin');
	const salonKey = findColumnKey(keys, 'salonId');
	const cursoKey = findColumnKey(keys, 'cursoId');

	if (!diaKey && !inicioKey && !finKey) return [];

	return data.map((raw, index) => {
		const diaSemana = diaKey ? parseDiaSemana(raw[diaKey]) : null;
		const horaInicio = inicioKey ? parseHora(raw[inicioKey]) : '';
		const horaFin = finKey ? parseHora(raw[finKey]) : '';
		const salon = resolveSalon(salonKey ? raw[salonKey] : null, salones);
		const curso = resolveCurso(cursoKey ? raw[cursoKey] : null, cursos, salon.option?.gradoId ?? null);

		const errors = [
			validateDia(diaSemana),
			validateHoras(horaInicio, horaFin),
			salon.error,
			curso.error,
			validateCursoDelGrado(curso.option, salon.option),
		].filter((e): e is string => e !== null);

		return {
			fila: index + 2, // +2: la fila 1 es el header
			diaSemana,
			diaLabel: getDiaLabel(diaSemana),
			horaInicio,
			horaFin,
			salonId: salon.id,
			cursoId: curso.id,
			salonLabel: salon.label,
			cursoLabel: curso.label,
			valido: errors.length === 0,
			error: errors.length === 0 ? null : errors.join(', '),
		};
	});
}
