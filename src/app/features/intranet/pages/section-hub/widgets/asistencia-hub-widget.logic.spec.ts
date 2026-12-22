import { describe, expect, it } from 'vitest';

import type { AsistenciaAdminEstadisticas, SolicitudJustificacionAsistenciaDto } from '@data/models';

import {
	buildAsistenciaAttention,
	buildAsistenciaDonut,
	buildAsistenciaPending,
	buildAsistenciaKpis,
	countPendingJustifications,
	presentTone,
} from './asistencia-hub-widget.logic';

function stats(over: Partial<AsistenciaAdminEstadisticas> = {}): AsistenciaAdminEstadisticas {
	return {
		fecha: '2026-12-22',
		totalRegistros: 0,
		completas: 0,
		incompletas: 0,
		registrosManuales: 0,
		registrosWebhook: 0,
		totalEstudiantes: 0,
		totalProfesores: 0,
		totalAsistentesAdmin: 0,
		completasEstudiantes: 0,
		completasProfesores: 0,
		completasAsistentesAdmin: 0,
		asistio: 0,
		falta: 0,
		tardanza: 0,
		total: 0,
		porcentajeAsistencia: 0,
		...over,
	};
}

describe('asistencia-hub-widget.logic', () => {
	it('presentTone usa umbrales 90/75', () => {
		expect(presentTone(95)).toBe('ok');
		expect(presentTone(80)).toBe('warn');
		expect(presentTone(50)).toBe('danger');
	});

	it('cuenta solo justificaciones PENDIENTE', () => {
		const items = [
			{ estado: 'PENDIENTE' },
			{ estado: 'APROBADA' },
			{ estado: 'PENDIENTE' },
		] as SolicitudJustificacionAsistenciaDto[];
		expect(countPendingJustifications(items)).toBe(2);
	});

	it('omite KPIs de una fuente no disponible', () => {
		expect(buildAsistenciaKpis(null, null)).toEqual([]);
		expect(buildAsistenciaKpis(null, 3).map((k) => k.id)).toEqual(['justificaciones']);
		expect(buildAsistenciaKpis(stats({ total: 10 }), null).map((k) => k.id)).toEqual([
			'presentes',
			'tardanzas',
			'faltas',
		]);
	});

	it('sin registros muestra guion neutral', () => {
		const [presentes] = buildAsistenciaKpis(stats(), null);
		expect(presentes.value).toBe('—');
		expect(presentes.tone).toBe('neutral');
	});

	it('mapea porcentaje y tonos', () => {
		const kpis = buildAsistenciaKpis(
			stats({ total: 20, asistio: 18, porcentajeAsistencia: 90, falta: 2, tardanza: 1 }),
			0,
		);
		expect(kpis.find((k) => k.id === 'presentes')?.value).toBe('90%');
		expect(kpis.find((k) => k.id === 'faltas')?.tone).toBe('danger');
		expect(kpis.find((k) => k.id === 'tardanzas')?.tone).toBe('warn');
		expect(kpis.find((k) => k.id === 'justificaciones')?.tone).toBe('ok');
	});

	it('atención vacía cuando todo está en orden', () => {
		expect(buildAsistenciaAttention(stats({ total: 10 }), 0)).toEqual([]);
	});

	it('atención prioriza justificaciones y limita a 4 filas', () => {
		const rows = buildAsistenciaAttention(stats({ total: 10, falta: 1, incompletas: 2, tardanza: 3 }), 5);
		expect(rows.map((r) => r.id)).toEqual(['justificaciones', 'faltas', 'incompletas', 'tardanzas']);
		expect(rows[0].route).toBe('/intranet/justificacion-asistencia');
	});

	it('donut sin datos o sin registros no se dibuja', () => {
		expect(buildAsistenciaDonut(null)).toBeNull();
		expect(buildAsistenciaDonut(stats())).toBeNull();
	});

	it('donut arma segmentos y % central', () => {
		const donut = buildAsistenciaDonut(stats({ total: 20, asistio: 17, tardanza: 2, falta: 1, porcentajeAsistencia: 85 }));
		expect(donut?.segments.map((s) => s.value)).toEqual([17, 2, 1]);
		expect(donut?.centerValue).toBe('85%');
	});

	it('pendientes: vacío sin fuente, tono según cantidad', () => {
		expect(buildAsistenciaPending(null)).toEqual([]);
		expect(buildAsistenciaPending(0)[0].tone).toBe('success');
		expect(buildAsistenciaPending(4)[0]).toMatchObject({ value: 4, tone: 'warn' });
	});
});
