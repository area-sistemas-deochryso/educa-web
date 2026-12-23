import { describe, expect, it } from 'vitest';

import type { CapabilityCode } from '@app/shared/types/capability-codes.generated';
import type { NavMenuItem } from '@intranet-shared/components/layout/intranet-layout/components';

import {
	buildHubRoute,
	buildSectionHub,
	filterMenuItems,
	parseHubUrl,
	slugifyGroupLabel,
} from './intranet-menu-hubs';
import { MENU_ITEMS, buildModuloMenus, detectModuloFromUrl } from './intranet-menu.config';

// #region Helpers
const allCaps = () => new Set(MENU_ITEMS.map((i) => i.capability));
const adminMenu = (caps = allCaps()) => {
	const modulos = buildModuloMenus(caps, 'Administrador', {}, undefined);
	return { modulos, admin: modulos.find((m) => m.id === 'administrador') };
};
const routesOf = (items: NavMenuItem[]): string[] =>
	items.flatMap((i) => [...(i.route ? [i.route] : []), ...routesOf(i.children ?? [])]);
// #endregion

describe('intranet-menu-hubs — slug y rutas', () => {
	it('genera slugs estables sin tildes ni espacios', () => {
		expect(slugifyGroupLabel('Académico')).toBe('academico');
		expect(slugifyGroupLabel('Mi Aula')).toBe('mi-aula');
		expect(slugifyGroupLabel('Diagnóstico')).toBe('diagnostico');
	});

	it('arma y parsea la ruta del hub genérico', () => {
		const route = buildHubRoute('administrador', 'Asistencia');
		expect(route).toBe('/intranet/hub/administrador/asistencia');
		expect(parseHubUrl(`${route}?x=1`)).toEqual({ moduloId: 'administrador', slug: 'asistencia' });
		expect(parseHubUrl('/intranet/hub/inexistente/asistencia')).toBeNull();
		expect(parseHubUrl('/intranet/admin/cursos')).toBeNull();
	});
});

describe('buildModuloMenus — menú solo hubs', () => {
	it('colapsa cada group en UNA hoja sin hijos que apunta a su hub', () => {
		const { admin } = adminMenu();
		const labels = admin?.items.map((i) => i.label) ?? [];

		expect(labels).toEqual(expect.arrayContaining(['Académico', 'Asistencia', 'Pagos', 'Monitoreo', 'Permisos']));
		for (const item of admin?.items ?? []) {
			expect(item.children).toBeUndefined();
			expect(item.route).toBeTruthy();
		}
		expect(admin?.items.find((i) => i.label === 'Pagos')?.route).toBe('/intranet/hub/administrador/pagos');
	});

	it('Monitoreo y Permisos apuntan a su hub propio', () => {
		const { admin } = adminMenu();

		expect(admin?.items.find((i) => i.label === 'Monitoreo')?.route).toBe('/intranet/admin/monitoreo');
		expect(admin?.items.find((i) => i.label === 'Permisos')?.route).toBe('/intranet/admin/permisos');
	});

	it('los items sin group quedan como hojas (Videoconferencias)', () => {
		const { modulos } = adminMenu();
		const inicio = modulos.find((m) => m.id === 'inicio');

		expect(inicio?.items.some((i) => i.route === '/intranet')).toBe(true);
	});

	it('el árbol completo para búsqueda sigue alcanzando TODAS las páginas', () => {
		const { admin } = adminMenu();
		const searchRoutes = routesOf(admin?.searchItems ?? []);

		expect(searchRoutes).toContain('/intranet/admin/pagos/registrar');
		expect(searchRoutes).toContain('/intranet/admin/asistencias/gestion');
		expect(searchRoutes).toContain('/intranet/admin/monitoreo/correos/bandeja');
		expect(routesOf(admin?.items ?? [])).not.toContain('/intranet/admin/pagos/registrar');
	});

	it('detectModuloFromUrl resuelve el módulo para el hub y para las páginas hijas', () => {
		const { modulos } = adminMenu();

		expect(detectModuloFromUrl('/intranet/hub/administrador/pagos', modulos)).toBe('administrador');
		expect(detectModuloFromUrl('/intranet/admin/pagos/registrar', modulos)).toBe('administrador');
		expect(detectModuloFromUrl('/intranet/admin/monitoreo/correos/bandeja', modulos)).toBe('administrador');
	});

	it('filtra por rol: un Estudiante no recibe los hubs de admin y sí los suyos', () => {
		const modulos = buildModuloMenus(allCaps(), 'Estudiante', {}, undefined);

		expect(modulos.map((m) => m.id)).not.toContain('administrador');
		const est = modulos.find((m) => m.id === 'estudiante');
		expect(est?.items.map((i) => i.label)).toEqual(expect.arrayContaining(['Mi Aula', 'Mi Seguimiento', 'Mensajes']));
	});

	it('filtra por capability: sin PAGOS_API_MANAGE no hay hub de Pagos', () => {
		const caps = allCaps();
		caps.delete('PAGOS_API_MANAGE');
		const { admin } = adminMenu(caps);

		expect(admin?.items.map((i) => i.label)).not.toContain('Pagos');
		expect(routesOf(admin?.searchItems ?? [])).not.toContain('/intranet/admin/pagos');
	});

	it('un grupo cuyo hub propio no es alcanzable cae al hub genérico', () => {
		// Solo páginas hijas de Monitoreo, sin la capability de «Resumen» (la landing del hub propio).
		const caps = new Set<CapabilityCode>(['INTRANET', 'ERROR_LOGS_API_VIEW']);
		const { admin } = adminMenu(caps);

		expect(admin?.items.find((i) => i.label === 'Monitoreo')?.route).toBe('/intranet/hub/administrador/monitoreo');
	});
});

describe('buildSectionHub — acceso y contenido del hub', () => {
	const ctx = (caps: Set<string>, rol: 'Administrador' | 'Estudiante' = 'Administrador') => ({
		userCapabilities: caps,
		rol,
	});

	it('es null (hub oculto) si el usuario no puede abrir ninguna página del grupo', () => {
		expect(buildSectionHub('administrador', 'pagos', MENU_ITEMS, ctx(new Set(['INTRANET'])))).toBeNull();
		expect(buildSectionHub('administrador', 'no-existe', MENU_ITEMS, ctx(allCaps()))).toBeNull();
	});

	it('es null si el rol no corresponde aunque tenga la capability (soloParaRol)', () => {
		expect(buildSectionHub('administrador', 'pagos', MENU_ITEMS, ctx(allCaps(), 'Estudiante'))).toBeNull();
	});

	it('cuenta solo las páginas disponibles para el usuario', () => {
		const hub = buildSectionHub('administrador', 'pagos', MENU_ITEMS, ctx(allCaps()));

		expect(hub?.groupLabel).toBe('Pagos');
		expect(hub?.total).toBe(MENU_ITEMS.filter((i) => i.modulo === 'administrador' && i.group?.label === 'Pagos').length);
	});

	it('agrupa por subgroup cuando existe (Asistencia: Admin > Gestión diaria)', () => {
		const hub = buildSectionHub('administrador', 'asistencia', MENU_ITEMS, ctx(allCaps()));
		const labels = hub?.sections.map((s) => s.label);

		expect(labels).toContain('Admin › Gestión diaria');
		expect(labels).toContain('Admin');
		// Las páginas sin subgrupo (Asistencia diaria) van primero y sin encabezado.
		expect(hub?.sections[0].label).toBeNull();
	});

	it('filterMenuItems aplica capability y soloParaRol igual que el menú', () => {
		const out = filterMenuItems(MENU_ITEMS, ctx(new Set(['CALENDARIO_PAGE_USE']), 'Estudiante'));

		expect(out.every((i) => i.capability === 'CALENDARIO_PAGE_USE')).toBe(true);
		expect(out.some((i) => i.modulo === 'estudiante')).toBe(true);
		expect(out.some((i) => i.modulo === 'profesor')).toBe(false);
	});
});
