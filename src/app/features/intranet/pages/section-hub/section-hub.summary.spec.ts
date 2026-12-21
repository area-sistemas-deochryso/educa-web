import { describe, expect, it } from 'vitest';

import { MENU_ITEMS } from '@intranet-shared/config/intranet-menu.config';
import { buildSectionHub } from '@intranet-shared/config/intranet-menu-hubs';

import { buildHubConclusion } from './section-hub.summary';

const ctx = { userCapabilities: new Set(MENU_ITEMS.map((i) => i.capability)), rol: 'Administrador' as const };

describe('buildHubConclusion', () => {
	it('lidera con el conteo de páginas disponibles', () => {
		const hub = buildSectionHub('administrador', 'pagos', MENU_ITEMS, ctx);
		const result = buildHubConclusion(hub);

		expect(result.conclusion).toBe(`Tienes ${hub?.total} páginas disponibles en Pagos.`);
		expect(result.explanation).toBeNull();
	});

	it('menciona las áreas cuando hay subgrupos', () => {
		const result = buildHubConclusion(buildSectionHub('administrador', 'asistencia', MENU_ITEMS, ctx));

		expect(result.explanation).toMatch(/áreas/);
	});

	it('informa que no hay páginas cuando el hub no existe para el usuario', () => {
		const result = buildHubConclusion(null);

		expect(result.conclusion).toBe('No tienes páginas disponibles en esta sección.');
	});
});
