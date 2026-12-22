import { describe, expect, it } from 'vitest';

import { MENU_ITEMS } from '@intranet-shared/config/intranet-menu.config';
import { buildSectionHub } from '@intranet-shared/config/intranet-menu-hubs';

import { HUB_THEMES, resolveHubPrimaryAction, resolveHubTheme } from './hub-themes';

const adminCtx = { userCapabilities: new Set(MENU_ITEMS.map((i) => i.capability)), rol: 'Administrador' as const };

function luminance(hex: string): number {
	const [r, g, b] = [1, 3, 5].map((i) => {
		const v = parseInt(hex.slice(i, i + 2), 16) / 255;
		return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Contraste WCAG del texto blanco sobre un color de fondo. */
function whiteContrast(hex: string): number {
	return 1.05 / (luminance(hex) + 0.05);
}

describe('HUB_THEMES', () => {
	it.each(Object.entries(HUB_THEMES))('los acentos de %s dan contraste AA con texto blanco', (_key, theme) => {
		expect(whiteContrast(theme.accent1)).toBeGreaterThanOrEqual(4.5);
		expect(whiteContrast(theme.accent2)).toBeGreaterThanOrEqual(4.5);
	});

	it.each(Object.entries(HUB_THEMES).filter(([, t]) => t.primaryRoute))(
		'la acción principal de %s existe en MENU_ITEMS dentro de su grupo',
		(key, theme) => {
			const [modulo, group] = key.split('|');
			const exists = MENU_ITEMS.some(
				(i) => i.modulo === modulo && i.group?.label === group && i.route === theme.primaryRoute,
			);

			expect(exists).toBe(true);
		},
	);

	it('cada grupo con hub tiene tema propio', () => {
		const keys = new Set(
			MENU_ITEMS.filter((i) => i.group && i.modulo !== 'apoderado').map((i) => `${i.modulo}|${i.group?.label}`),
		);

		for (const key of keys) expect(HUB_THEMES[key], key).toBeDefined();
	});

	it('cae al tema neutro si el grupo no tiene tema', () => {
		expect(resolveHubTheme('administrador', 'Inexistente').illustration).toBe('generic');
	});
});

describe('resolveHubPrimaryAction', () => {
	it('devuelve la página del tema cuando el usuario puede abrirla', () => {
		const hub = buildSectionHub('administrador', 'pagos', MENU_ITEMS, adminCtx);
		const action = resolveHubPrimaryAction(resolveHubTheme('administrador', 'Pagos'), hub);

		expect(action).toEqual({ label: 'Registrar pago', route: '/intranet/admin/pagos/registrar', queryParams: undefined });
	});

	it('no muestra botón si el usuario no puede abrir esa ruta', () => {
		const ctx = {
			userCapabilities: new Set(MENU_ITEMS.filter((i) => i.route !== '/intranet/admin/pagos/registrar').map((i) => i.capability)),
			rol: 'Administrador' as const,
			routeAccess: undefined,
		};
		const restricted = buildSectionHub('administrador', 'pagos', MENU_ITEMS.filter((i) => i.route !== '/intranet/admin/pagos/registrar'), ctx);

		expect(resolveHubPrimaryAction(resolveHubTheme('administrador', 'Pagos'), restricted)).toBeNull();
	});

	it('devuelve null sin hub', () => {
		expect(resolveHubPrimaryAction(resolveHubTheme('administrador', 'Pagos'), null)).toBeNull();
	});
});
