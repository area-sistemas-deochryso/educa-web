import {
	type DiaSemana,
	type HorarioAsignarEstudiantesSalonResultadoDto,
	type HorarioCruceEstudianteDto,
} from '../models/horario.interface';
import { getDiaLabel } from './horario-import.config';

/** Cuántos cruces se detallan en el aviso; el resto se resume como «y N más». */
export const MAX_CRUCES_EN_AVISO = 3;

export interface ResumenAsignacionSalon {
	severity: 'success' | 'info' | 'warn';
	detail: string;
}

export function describirCruce(cruce: HorarioCruceEstudianteDto): string {
	const dia = getDiaLabel(cruce.diaSemana as DiaSemana);
	return `${cruce.estudianteNombre}: ${cruce.cursoNombre} (${dia} ${cruce.horaInicio}-${cruce.horaFin})`;
}

/**
 * Texto del aviso tras asignar a todos los horarios del salón (brief 1009).
 * Con cruces es advertencia: el admin tiene que resolverlos a mano.
 */
export function resumirAsignacionSalon(r: HorarioAsignarEstudiantesSalonResultadoDto): ResumenAsignacionSalon {
	if (r.horariosSalon === 0) {
		return { severity: 'info', detail: 'El salón no tiene horarios activos.' };
	}

	const partes = [`${r.asignados} ${r.asignados === 1 ? 'asignación nueva' : 'asignaciones nuevas'}`];
	if (r.yaEstaban > 0) partes.push(`${r.yaEstaban} ya ${r.yaEstaban === 1 ? 'estaba' : 'estaban'}`);

	if (r.conCruce.length === 0) {
		return r.asignados === 0
			? { severity: 'info', detail: 'Ya estaba en todos los horarios del salón.' }
			: { severity: 'success', detail: `${partes.join(' · ')}.` };
	}

	partes.push(`${r.conCruce.length} con cruce`);
	const detallados = r.conCruce.slice(0, MAX_CRUCES_EN_AVISO).map(describirCruce);
	const resto = r.conCruce.length - detallados.length;
	const cruces = detallados.join('; ') + (resto > 0 ? `; y ${resto} más` : '');

	return { severity: 'warn', detail: `${partes.join(' · ')}. No se asignó por cruce: ${cruces}.` };
}
