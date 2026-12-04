import { describe, expect, it } from 'vitest';

import type { HorarioAsignarEstudiantesSalonResultadoDto, HorarioCruceEstudianteDto } from '../models/horario.interface';
import { MAX_CRUCES_EN_AVISO, resumirAsignacionSalon } from './horario-asignacion-salon.utils';

function cruce(horarioId: number, curso = 'Física'): HorarioCruceEstudianteDto {
	return {
		estudianteId: 1,
		estudianteNombre: 'Ana Pérez',
		horarioId,
		cursoNombre: curso,
		diaSemana: 2,
		horaInicio: '08:00',
		horaFin: '09:00',
	};
}

function resultado(parcial: Partial<HorarioAsignarEstudiantesSalonResultadoDto>): HorarioAsignarEstudiantesSalonResultadoDto {
	return { horariosSalon: 10, asignados: 0, yaEstaban: 0, conCruce: [], ...parcial };
}

describe('resumirAsignacionSalon (brief 1009)', () => {
	it('sin cruces y con asignaciones nuevas → éxito con los conteos', () => {
		const r = resumirAsignacionSalon(resultado({ asignados: 9, yaEstaban: 1 }));

		expect(r.severity).toBe('success');
		expect(r.detail).toBe('9 asignaciones nuevas · 1 ya estaba.');
	});

	it('con cruces → advertencia que nombra alumno, curso, día y hora', () => {
		const r = resumirAsignacionSalon(resultado({ asignados: 8, conCruce: [cruce(5)] }));

		expect(r.severity).toBe('warn');
		expect(r.detail).toContain('8 asignaciones nuevas · 1 con cruce');
		expect(r.detail).toContain('Ana Pérez: Física (Martes 08:00-09:00)');
	});

	it(`con más de ${MAX_CRUCES_EN_AVISO} cruces → detalla los primeros y resume el resto`, () => {
		const cruces = [1, 2, 3, 4, 5].map((id) => cruce(id, `Curso ${id}`));
		const r = resumirAsignacionSalon(resultado({ conCruce: cruces }));

		expect(r.detail).toContain('Curso 3');
		expect(r.detail).not.toContain('Curso 4');
		expect(r.detail).toContain('y 2 más');
	});

	it('ya estaba en todos → info, no éxito engañoso', () => {
		const r = resumirAsignacionSalon(resultado({ yaEstaban: 10 }));

		expect(r.severity).toBe('info');
		expect(r.detail).toBe('Ya estaba en todos los horarios del salón.');
	});

	it('salón sin horarios activos → info', () => {
		const r = resumirAsignacionSalon(resultado({ horariosSalon: 0 }));

		expect(r.severity).toBe('info');
	});
});
