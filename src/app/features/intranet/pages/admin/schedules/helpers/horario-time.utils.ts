import type { HorarioResponseDto, HorarioWeeklyBlock } from '../models/horario.interface';
import { cursoColorFor } from '@intranet-shared/config/curso-colors';
import { timeToMinutes } from '@intranet-shared/helpers';

/**
 * Construye los bloques semanales para la vista de calendario.
 * Asigna un color por curso de forma determinística.
 */
export function buildWeeklyBlocks(horarios: HorarioResponseDto[], dark = false): HorarioWeeklyBlock[] {
	return horarios.map((horario) => ({
		horario,
		dia: horario.diaSemana,
		color: cursoColorFor(horario.cursoId, dark),
		startMinutes: timeToMinutes(horario.horaInicio),
		endMinutes: timeToMinutes(horario.horaFin),
	}));
}
