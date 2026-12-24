import { describe, expect, it } from 'vitest';

import { MENU_ITEMS } from './intranet-menu.config';

describe('MENU_ITEMS frequency', () => {
	it('marca como ocasionales solo las páginas de preparación/configuración acordadas', () => {
		const occasional = MENU_ITEMS.filter((i) => i.frequency === 'occasional').map((i) => `${i.group?.label}/${i.label}`);

		expect(occasional.sort()).toEqual([
			'Ayuda/Modo informativo',
			'Ayuda/Tipos de Ticket',
			'Herramientas/Prueba k6',
			'Pagos/Configurar año',
			'Pagos/Fichas de inscripción',
			'Pagos/Importar desde Excel',
			'Pagos/Matrícula y cargos',
			'Permisos/Catálogo',
		]);
	});
});
