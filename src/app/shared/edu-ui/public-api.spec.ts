import { describe, expect, it } from 'vitest';
import * as api from './public-api';

/**
 * P127 F3 — la API de estas piezas está congelada: las pantallas F4+ dependen de estos nombres.
 * Si falla, alguien renombró o quitó un símbolo exportado. Cambiarlo exige revisar a todos sus consumidores.
 */
const FROZEN_P127_F3_SYMBOLS = [
	'EduStatusChip',
	'EduStatusCell',
	'EDU_ATTENDANCE_STATUS',
	'EDU_TASK_STATUS',
	'EduStackedBar',
	'EduNowCard',
	'EduGridNav',
	'EduMonthCalendar',
	'EduActionBar',
	'EduStateBlock',
	'EduPeriodNav',
	// extendidos: edu-tab [count] y edu-table [ariaLabel] viven en componentes ya exportados
	'EduTab',
	'EduTable',
] as const;

describe('public-api — P127 F3 (API congelada)', () => {
	it.each(FROZEN_P127_F3_SYMBOLS)('exporta %s', (symbol) => {
		expect((api as Record<string, unknown>)[symbol]).toBeDefined();
	});

	it('los mapas de estado cubren exactamente los estados del catálogo', () => {
		expect(Object.keys(api.EDU_ATTENDANCE_STATUS)).toEqual(['present', 'late', 'absent', 'justified', 'unregistered']);
		expect(Object.keys(api.EDU_TASK_STATUS)).toEqual(['pending', 'draft', 'submitted', 'graded', 'overdue']);
	});
});
