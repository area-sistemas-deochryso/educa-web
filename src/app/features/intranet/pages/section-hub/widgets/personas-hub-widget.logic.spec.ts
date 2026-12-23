import { describe, expect, it } from 'vitest';

import type { UsuariosEstadisticas } from '../../admin/users/models';
import { buildCalidadBars, buildPersonasAtencion, buildPersonasDonut, buildPersonasWidgetSummary, hasAnySource, personalAdministrativo } from './personas-hub-widget.logic';

const stats: UsuariosEstadisticas = {
	totalUsuarios: 100,
	totalDirectores: 1,
	totalAsistentesAdministrativos: 2,
	totalPromotores: 3,
	totalCoordinadoresAcademicos: 4,
	totalProfesores: 20,
	totalApoderados: 50,
	totalEstudiantes: 70,
	usuariosActivos: 90,
	usuariosInactivos: 10,
};

describe('personas-hub-widget.logic', () => {
	it('sums administrative staff roles', () => {
		expect(personalAdministrativo(stats)).toBe(10);
	});

	it('builds the role donut without guardians', () => {
		const { donut, total } = buildPersonasDonut(stats);
		expect(donut?.map((d) => d.value)).toEqual([70, 20, 10]);
		expect(total).toBe(100);
		expect(buildPersonasDonut(null).donut).toBeNull();
	});

	it('builds quality bars only for the sources that loaded', () => {
		expect(buildCalidadBars({ stats: null, sinCorreoApoderado: null, correosConFallo: null })).toBeNull();
		const bars = buildCalidadBars({ stats: null, sinCorreoApoderado: 0, correosConFallo: 3 });
		expect(bars?.map((b) => b.tone)).toEqual(['danger', 'success']);
	});

	it('lists attention rows linking to Calidad de datos only when there are cases', () => {
		expect(buildPersonasAtencion({ stats, sinCorreoApoderado: 0, correosConFallo: 0 })).toEqual([]);
		const rows = buildPersonasAtencion({ stats, sinCorreoApoderado: 1, correosConFallo: 2 });
		expect(rows.map((r) => r.id)).toEqual(['correos', 'sin-correo-apoderado']);
		expect(rows[0].texto).toContain('correos inválidos');
		expect(rows[1].texto).toContain('1 estudiante sin correo');
		expect(rows.every((r) => r.ruta === '/intranet/admin/usuarios/calidad')).toBe(true);
	});

	it('builds a summary with three KPIs and hides when no source answered', () => {
		const s = buildPersonasWidgetSummary({ stats, sinCorreoApoderado: 0, correosConFallo: 0 });
		expect(s.kpis.map((k) => k.id)).toEqual(['total', 'activos', 'inactivos']);
		expect(s.kpis[2].tone).toBe('warn');
		expect(hasAnySource({ stats: null, sinCorreoApoderado: null, correosConFallo: null })).toBe(false);
		expect(hasAnySource({ stats: null, sinCorreoApoderado: 0, correosConFallo: null })).toBe(true);
	});
});
