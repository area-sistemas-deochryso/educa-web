import { describe, expect, it } from 'vitest';
import { derivarEstadoTarea, type EntradaEstadoTarea } from './contenido-tarea.helpers';

const base: EntradaEstadoTarea = { entregas: [], evaluacion: null, fechaLimite: '2026-10-20T23:59:00', hoyIso: '2026-10-10' };
const con = (extra: Partial<EntradaEstadoTarea>): EntradaEstadoTarea => ({ ...base, ...extra });

describe('derivarEstadoTarea', () => {
	it('sin archivos y con plazo vigente: pendiente', () => {
		expect(derivarEstadoTarea(base)).toBe('pending');
	});

	it('sin archivos y sin fecha límite: pendiente, nunca vencida', () => {
		expect(derivarEstadoTarea(con({ fechaLimite: null, hoyIso: '2030-01-01' }))).toBe('pending');
	});

	it('sin archivos y plazo anterior a hoy: vencida', () => {
		expect(derivarEstadoTarea(con({ hoyIso: '2026-10-21' }))).toBe('overdue');
	});

	it('el día de la fecha límite todavía es pendiente', () => {
		expect(derivarEstadoTarea(con({ hoyIso: '2026-10-20' }))).toBe('pending');
	});

	it('la vencida la decide el servidor cuando hay evaluación, aunque el reloj local diga lo contrario', () => {
		expect(derivarEstadoTarea(con({ evaluacion: { nota: null, vencida: true } }))).toBe('overdue');
	});

	it('solo borradores: borrador, aunque el plazo haya pasado', () => {
		expect(derivarEstadoTarea(con({ entregas: [{ publicado: false }], hoyIso: '2026-11-01' }))).toBe('draft');
	});

	it('un archivo publicado basta para entregada', () => {
		expect(derivarEstadoTarea(con({ entregas: [{ publicado: false }, { publicado: true }] }))).toBe('submitted');
	});

	it('con nota del servidor: calificada, aun sin entrega propia cargada', () => {
		expect(derivarEstadoTarea(con({ entregas: undefined, evaluacion: { nota: 0 } }))).toBe('graded');
		expect(derivarEstadoTarea(con({ entregas: [{ publicado: true }], evaluacion: { nota: 14 } }))).toBe('graded');
	});

	it('evaluación sin nota no califica la tarea', () => {
		expect(derivarEstadoTarea(con({ entregas: [{ publicado: true }], evaluacion: { nota: null } }))).toBe('submitted');
	});

	it('mientras los archivos propios no cargan no se afirma ningún estado', () => {
		expect(derivarEstadoTarea(con({ entregas: undefined }))).toBeNull();
	});
});
