import { describe, expect, it } from 'vitest';

import type { MenuItemDef } from '@intranet-shared/config/intranet-menu.config';

import { buildSiblingPills } from './hub-siblings';

const item = (route: string, group: string, extra: Partial<MenuItemDef> = {}): MenuItemDef =>
	({ route, label: route, icon: 'pi pi-x', modulo: 'administrador', group: { label: group, icon: 'pi pi-x' }, ...extra }) as MenuItemDef;

const ctx = { userCapabilities: new Set<string>() };

describe('buildSiblingPills', () => {
	const items = [
		item('/a', 'Pagos'),
		item('/b', 'Asistencia'),
		item('/c', 'Asistencia'),
		item('/d', 'Diagnóstico', { modulo: 'profesor' }),
	];

	it('crea un pill por grupo del módulo, ordenado en español', () => {
		const pills = buildSiblingPills('administrador', 'pagos', items, ctx);
		expect(pills.map((p) => p.label)).toEqual(['Asistencia', 'Pagos']);
	});

	it('marca activo solo el grupo cuyo slug coincide', () => {
		const pills = buildSiblingPills('administrador', 'pagos', items, ctx);
		expect(pills.filter((p) => p.active).map((p) => p.label)).toEqual(['Pagos']);
	});

	it('apunta al hub genérico cuando el grupo no tiene hub propio', () => {
		const pills = buildSiblingPills('administrador', 'pagos', items, ctx);
		expect(pills[1].route).toBe('/intranet/hub/administrador/pagos');
	});

	it('no incluye grupos de otros módulos', () => {
		const pills = buildSiblingPills('administrador', 'x', items, ctx);
		expect(pills.some((p) => p.label === 'Diagnóstico')).toBe(false);
	});
});
