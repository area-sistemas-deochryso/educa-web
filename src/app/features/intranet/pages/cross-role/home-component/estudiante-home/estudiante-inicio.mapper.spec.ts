// #region Imports
import { describe, expect, it } from 'vitest';

import type { ResumenAsistencia, TareaPendienteDto } from '@data/models';
import { asistenciaDeHoy, porEntregar } from './estudiante-inicio.mapper';
// #endregion

const HOY = new Date(2026, 8, 29, 10, 0);

const tarea = (tareaId: number, fechaLimite: string | null): TareaPendienteDto => ({
	tareaId,
	titulo: `Tarea ${tareaId}`,
	cursoNombre: 'Matemática',
	horarioId: 5,
	fechaLimite,
	esNueva: false,
});

describe('porEntregar', () => {
	it('dice el plazo con palabras y marca solo las vencidas', () => {
		const filas = porEntregar(
			[
				tarea(1, '2026-09-28T23:00:00'),
				tarea(2, '2026-09-29T23:00:00'),
				tarea(3, '2026-09-30T08:00:00'),
				tarea(4, '2026-10-02T08:00:00'),
				tarea(5, null),
			],
			HOY,
		);

		expect(filas.map((f) => f.plazo)).toEqual([
			'Venció el 28/09',
			'Vence hoy',
			'Vence mañana',
			'Vence el 02/10',
			'Sin fecha límite',
		]);
		expect(filas.filter((f) => f.vencida).map((f) => f.tareaId)).toEqual([1]);
	});
});

describe('asistenciaDeHoy', () => {
	const respuesta = (parcial: Partial<ResumenAsistencia>): ResumenAsistencia =>
		({ graOrden: 9, detalle: [], feriados: [], ...parcial }) as ResumenAsistencia;

	it('sin la cifra del servidor no inventa una', () => {
		expect(asistenciaDeHoy(respuesta({}), HOY)).toBeNull();
	});

	it('toma el porcentaje del servidor y no lo recalcula', () => {
		const hoy = asistenciaDeHoy(
			respuesta({
				resumen: { presentes: 1, tardanzas: 1, faltas: 0, justificados: 0, diasExigibles: 2, porcentaje: 73 },
			}),
			HOY,
		);

		expect(hoy?.porcentaje).toBe(73);
		expect(hoy?.entrada).toBeNull();
		expect(hoy?.estado?.label).toBe('Sin entrada aún');
	});
});
