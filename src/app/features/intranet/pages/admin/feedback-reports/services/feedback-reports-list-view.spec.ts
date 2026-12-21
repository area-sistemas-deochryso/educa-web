import { describe, expect, it } from 'vitest';

import type { ReporteUsuarioListaDto } from '@core/services/feedback';

import { estadoLabel, estadoTone, reportDetailRows, reportMeta, tipoLabel } from './feedback-reports-list-view';

const sample = {
	id: 1,
	tipo: 'OTRO',
	descripcionResumen: 'La página tarda',
	tienePropuesta: true,
	url: '/intranet',
	usuarioDni: null,
	usuarioRol: null,
	usuarioNombre: null,
	estado: 'NUEVO',
	fechaReg: '2026-07-21T22:28:00',
} as unknown as ReporteUsuarioListaDto;

describe('feedback-reports-list-view', () => {
	it('estado en español con su tono', () => {
		expect(estadoLabel('EN_PROGRESO')).toBe('En progreso');
		expect(estadoTone('NUEVO')).toBe('info');
	});

	it('línea de contexto: el año solo si no es el actual', () => {
		expect(reportMeta(sample, new Date(2026, 11, 1))).toBe(`${tipoLabel('OTRO')} · 21/07 · con propuesta`);
		expect(reportMeta(sample, new Date(2027, 0, 1))).toContain('21/07/2026');
	});

	it('filas del detalle con usuario anónimo', () => {
		expect(reportDetailRows(sample).map((r) => r.value)).toEqual(['Anónimo', '21/07/2026 22:28', 'La página tarda']);
	});
});
