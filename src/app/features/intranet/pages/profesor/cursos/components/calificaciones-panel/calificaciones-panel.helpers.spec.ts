import { describe, expect, it } from 'vitest';
import type { CalificacionConNotasDto } from '@features/intranet/pages/profesor/models';
import {
	coincideFiltro,
	contarCalificados,
	contarPorEstado,
	estadoEvaluacion,
	fraccionAPercent,
	pesoSemanaPercent,
	tipoVisual,
} from './calificaciones-panel.helpers';

function cal(id: number, fecha: string, estudiantes: number[], peso = 0.2): CalificacionConNotasDto {
	return {
		id,
		peso,
		fechaEvaluacion: `${fecha}T00:00:00`,
		notas: estudiantes.map((estudianteId) => ({ estudianteId, nota: 15 })),
		calificados: new Set(estudiantes).size,
	} as unknown as CalificacionConNotasDto;
}

const HOY = '2026-12-19';

describe('calificaciones-panel.helpers', () => {
	it('usa los calificados del servidor, no cuenta notas', () => {
		expect(contarCalificados(cal(1, HOY, [1, 1, 2]))).toBe(2);
	});

	it('sin alumnos del salón no hay estado', () => {
		expect(estadoEvaluacion(cal(1, HOY, [1]), 0, HOY)).toBeNull();
	});

	it('completa cuando todos tienen nota, aunque la fecha pasó', () => {
		expect(estadoEvaluacion(cal(1, '2026-12-01', [1, 2]), 2, HOY)).toBe('completa');
	});

	it('atrasada si la fecha es anterior a hoy y faltan notas; pendiente si es hoy o futura', () => {
		expect(estadoEvaluacion(cal(1, '2026-12-18', [1]), 2, HOY)).toBe('atrasada');
		expect(estadoEvaluacion(cal(2, HOY, [1]), 2, HOY)).toBe('pendiente');
		expect(estadoEvaluacion(cal(3, '2026-12-20', []), 2, HOY)).toBe('pendiente');
	});

	it('cuenta por estado y el filtro coincide', () => {
		const cals = [cal(1, '2026-12-01', [1, 2]), cal(2, '2026-12-01', [1]), cal(3, '2026-12-25', [])];
		expect(contarPorEstado(cals, 2, HOY)).toEqual({ todas: 3, atrasada: 1, pendiente: 1, completa: 1 });
		expect(coincideFiltro('atrasada', 'todas')).toBe(true);
		expect(coincideFiltro('atrasada', 'completa')).toBe(false);
		expect(coincideFiltro(null, 'pendiente')).toBe(false);
	});

	it('suma el peso de la semana y convierte fracciones', () => {
		expect(pesoSemanaPercent([cal(1, HOY, [], 0.1), cal(2, HOY, [], 0.25)])).toBe(35);
		expect(fraccionAPercent(0.76)).toBe(76);
	});

	it('tipo desconocido cae en neutral', () => {
		expect(tipoVisual('Otro').tono).toBe('neutral');
		expect(tipoVisual('Examen').tono).toBe('danger');
	});
});
