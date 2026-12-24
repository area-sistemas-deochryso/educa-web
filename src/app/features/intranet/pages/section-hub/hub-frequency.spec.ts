import { describe, expect, it } from 'vitest';

import { MENU_ITEMS } from '@intranet-shared/config/intranet-menu.config';
import { buildSectionHub } from '@intranet-shared/config/intranet-menu-hubs';

import { splitHubByFrequency } from './hub-frequency';

const ctx = { userCapabilities: new Set(MENU_ITEMS.map((i) => i.capability)), rol: 'Administrador' as const };
const labels = (sections: { items: { label: string }[] }[]) => sections.flatMap((s) => s.items.map((i) => i.label));

describe('splitHubByFrequency', () => {
	it('Pagos: configuración y fichas son ocasionales, el resto diario', () => {
		const { daily, occasional } = splitHubByFrequency(buildSectionHub('administrador', 'pagos', MENU_ITEMS, ctx));

		expect(labels(occasional).sort()).toEqual(['Configurar año', 'Fichas de inscripción', 'Importar desde Excel', 'Matrícula y cargos']);
		expect(labels(daily)).toContain('Registrar pago');
		expect(labels(daily)).not.toContain('Fichas de inscripción');
	});

	it('Ayuda: modo informativo y tipos de ticket son ocasionales', () => {
		const { occasional } = splitHubByFrequency(buildSectionHub('administrador', 'ayuda', MENU_ITEMS, ctx));

		expect(labels(occasional).sort()).toEqual(['Modo informativo', 'Tipos de Ticket']);
	});

	it('Diagnóstico: sin páginas ocasionales', () => {
		const { daily, occasional } = splitHubByFrequency(buildSectionHub('administrador', 'diagnostico', MENU_ITEMS, ctx));

		expect(occasional).toEqual([]);
		expect(daily.length).toBeGreaterThan(0);
	});

	it('no duplica páginas: daily + ocasional = total del hub', () => {
		const hub = buildSectionHub('administrador', 'pagos', MENU_ITEMS, ctx);
		const { daily, occasional } = splitHubByFrequency(hub);

		expect(labels(daily).length + labels(occasional).length).toBe(hub?.total);
	});

	it('hub nulo devuelve listas vacías', () => {
		expect(splitHubByFrequency(null)).toEqual({ daily: [], occasional: [] });
	});
});
