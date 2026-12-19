// #region Imports
import { describe, expect, it } from 'vitest';

import type { ResumenAsistencia, TareaPendienteDto } from '@data/models';
import type { HorarioProfesorDto } from '@features/intranet/pages/estudiante/models/estudiante.models';
import { asistenciaDeHoy, clasesDeHoy, porEntregar, semanaDelCurso } from './estudiante-inicio.mapper';
// #endregion

const HOY = new Date(2026, 8, 29, 10, 0);

const tarea = (tareaId: number, fechaLimite: string | null, vencida = false, esGrupal?: boolean): TareaPendienteDto => ({
	tareaId,
	titulo: `Tarea ${tareaId}`,
	cursoNombre: 'Matemática',
	horarioId: 5,
	fechaLimite,
	esNueva: false,
	vencida,
	esGrupal,
});

describe('porEntregar', () => {
	it('dice el plazo con palabras y marca solo las vencidas', () => {
		const filas = porEntregar(
			[
				tarea(1, '2026-09-28T23:00:00', true),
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

describe('porEntregar (contrato del servidor)', () => {
	it('toma «vencida» y «esGrupal» del servidor y no recalcula con el reloj del cliente', () => {
		// * El plazo está en el pasado para el cliente, pero el servidor dice que no venció (hora Perú).
		const [servidor, cliente] = porEntregar([tarea(1, '2026-09-28T23:00:00', false, true), tarea(2, '2026-09-30T08:00:00', true, false)], HOY);

		expect(servidor.vencida).toBe(false);
		expect(servidor.esGrupal).toBe(true);
		expect(cliente.vencida).toBe(true);
		expect(cliente.esGrupal).toBe(false);
	});

	it('si el servidor no envía «esGrupal», queda en null y no se afirma nada', () => {
		expect(porEntregar([tarea(1, null)], HOY)[0].esGrupal).toBeNull();
	});
});

describe('clasesDeHoy / semanaDelCurso', () => {
	const h = (parcial: Partial<HorarioProfesorDto>): HorarioProfesorDto =>
		({ id: 1, horaInicio: '08:00', horaFin: '09:00', cursoId: 1, cursoNombre: 'Matemática', ...parcial }) as HorarioProfesorDto;

	it('el progreso solo se muestra si la clase está en curso y el servidor lo envía', () => {
		const clases = clasesDeHoy([
			h({ id: 1, momentoHoy: 'en_curso', progresoClase: 67 }),
			h({ id: 2, momentoHoy: 'en_curso', horaInicio: '09:00' }),
			h({ id: 3, momentoHoy: 'proxima', progresoClase: 10, horaInicio: '10:00' }),
		]);

		expect(clases.map((c) => c.progreso)).toEqual([67, null, null]);
	});

	it('«Semana N de M» sale solo cuando llegan ambos datos', () => {
		expect(semanaDelCurso([h({ contenidoResumen: { numeroSemanas: 41, semanasConMaterial: 3, semanaActual: 38 } })])).toEqual({ actual: 38, total: 41 });
		expect(semanaDelCurso([h({ contenidoResumen: { numeroSemanas: 41, semanasConMaterial: 3 } }), h({})])).toBeNull();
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
