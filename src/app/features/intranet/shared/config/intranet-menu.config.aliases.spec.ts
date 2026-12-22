import { describe, expect, it } from 'vitest';

import {
	buildAllResults,
	scoreResult,
} from '../components/layout/intranet-layout/components/module-selector/module-selector.helpers';
import { MENU_ITEMS, buildModuloMenus } from './intranet-menu.config';

describe('aliases del menú (búsqueda)', () => {
	const caps = new Set(MENU_ITEMS.map((i) => i.capability));
	const results = () => buildAllResults(buildModuloMenus(caps, 'Administrador'));

	it('«usuarios», «cuentas» y «docentes» encuentran el Directorio', () => {
		for (const term of ['usuarios', 'cuentas', 'docentes']) {
			const hit = results().find((r) => r.route === '/intranet/admin/usuarios' && scoreResult(r, [term]) > 0);
			expect(hit?.label, term).toBe('Directorio');
		}
	});

	it('la descripción del Directorio menciona «Usuarios» para que se reconozca el nombre anterior', () => {
		const item = MENU_ITEMS.find((i) => i.route === '/intranet/admin/usuarios');
		expect(item?.description).toMatch(/Usuarios/);
	});
});
