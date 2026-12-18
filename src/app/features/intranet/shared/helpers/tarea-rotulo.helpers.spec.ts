import { afterEach, describe, expect, it, vi } from 'vitest';
import { fechaLimiteEstado, tareaEtiqueta } from './tarea-rotulo.helpers';

describe('tareaEtiqueta', () => {
	it('names exams, activities and tasks, individual or group', () => {
		expect(tareaEtiqueta({ tipo: 'EXAMEN', esGrupal: false })).toBe('Examen');
		expect(tareaEtiqueta({ tipo: 'ACTIVIDAD', esGrupal: true })).toBe('Actividad grupal');
		expect(tareaEtiqueta({ esGrupal: false })).toBe('Tarea individual');
	});
});

describe('fechaLimiteEstado', () => {
	afterEach(() => vi.useRealTimers());

	it('flags overdue, soon (2 days or less) and normal', () => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date('2026-12-18T12:00:00Z'));
		expect(fechaLimiteEstado('2026-12-17T12:00:00Z')).toBe('vencida');
		expect(fechaLimiteEstado('2026-12-20T12:00:00Z')).toBe('pronto');
		expect(fechaLimiteEstado('2026-12-25T12:00:00Z')).toBe('normal');
		expect(fechaLimiteEstado(null)).toBe('normal');
	});
});
