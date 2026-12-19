import { describe, expect, it } from 'vitest';
import type { AsistenciaCursoResumenDto } from '@features/intranet/pages/profesor/models';
import { formatPorcentaje, sumarConteos } from './attendance-summary-panel.helpers';

describe('formatPorcentaje', () => {
	it('null y ausente son «Sin registros», nunca 0 % (INV-C19)', () => {
		expect(formatPorcentaje(null)).toEqual({ text: 'Sin registros', severity: 'secondary' });
		expect(formatPorcentaje(undefined).text).toBe('Sin registros');
	});

	it('0 real del servidor se muestra como 0 %', () => {
		expect(formatPorcentaje(0)).toEqual({ text: '0 %', severity: 'danger' });
	});

	it('aplica los cortes 80 y 60 sin recalcular', () => {
		expect(formatPorcentaje(100).severity).toBe('success');
		expect(formatPorcentaje(80).severity).toBe('success');
		expect(formatPorcentaje(79).severity).toBe('warn');
		expect(formatPorcentaje(60).severity).toBe('warn');
		expect(formatPorcentaje(59).severity).toBe('danger');
	});
});

describe('formatPorcentaje — global del servidor', () => {
	it('redondea la cifra recibida sin recalcular y ausente es «Sin registros»', () => {
		expect(formatPorcentaje(87.6)).toEqual({ text: '88 %', severity: 'success' });
		expect(formatPorcentaje(undefined)).toEqual({ text: 'Sin registros', severity: 'secondary' });
	});
});

describe('sumarConteos', () => {
	const resumen: AsistenciaCursoResumenDto = {
		horarioId: 1,
		cursoNombre: 'Curso',
		salonDescripcion: 'Salón',
		totalClases: 10,
		estudiantes: [
			{ estudianteId: 1, nombreCompleto: 'A', dni: '1', totalPresente: 6, totalTarde: 1, totalFalto: 3, totalJustificadas: 2, porcentaje: 88, totalClases: 10 },
			{ estudianteId: 2, nombreCompleto: 'B', dni: '2', totalPresente: 9, totalTarde: 0, totalFalto: 1, totalClases: 10 },
		],
	};

	it('no deriva el % global de los conteos (viene del servidor)', () => {
		expect(sumarConteos({ ...resumen, porcentajeAsistenciaGlobal: 50 })).not.toHaveProperty('porcentajeAsistenciaGlobal');
	});

	it('suma P, T, F y J; J ausente cuenta 0', () => {
		expect(sumarConteos(resumen)).toEqual({ totalClases: 10, presentes: 15, tardes: 1, faltas: 4, justificadas: 2 });
	});
});
