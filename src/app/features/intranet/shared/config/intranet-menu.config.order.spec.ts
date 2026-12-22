import { describe, expect, it } from 'vitest';

import type { UserRole } from '@core/services/auth';
import type { ModuloId } from '@shared/constants';

import { buildSectionHub } from './intranet-menu-hubs';
import { compareGroupLabels } from './intranet-menu-order';
import { MENU_ITEMS, buildModuloMenus } from './intranet-menu.config';

// #region Helpers
const allCaps = () => new Set(MENU_ITEMS.map((i) => i.capability));
const topLabels = (modulo: ModuloId, rol: UserRole): string[] =>
	buildModuloMenus(allCaps(), rol).find((m) => m.id === modulo)?.items.map((i) => i.label) ?? [];
const hubLabels = (modulo: ModuloId, slug: string, rol: UserRole): string[] => {
	const hub = buildSectionHub(modulo, slug, MENU_ITEMS, { userCapabilities: allCaps(), rol });
	return hub?.sections.flatMap((s) => s.items.map((i) => i.label)) ?? [];
};
// #endregion

describe('orden del menú por rol (uso diario primero, técnico al final)', () => {
	it('Estudiante: aula y seguimiento antes que mensajes y extras', () => {
		expect(topLabels('estudiante', 'Estudiante')).toEqual([
			'Mi Aula',
			'Mi Seguimiento',
			'Mensajes',
			'Calendario',
		]);
	});

	it('Profesor: mismo esquema que Estudiante', () => {
		expect(topLabels('profesor', 'Profesor')).toEqual([
			'Mi Aula',
			'Mi Seguimiento',
			'Mensajes',
			'Calendario',
		]);
	});

	it('Administrador: operación diaria, personas y accesos, ayuda y al final lo técnico', () => {
		expect(topLabels('administrador', 'Administrador')).toEqual([
			'Asistencia',
			'Pagos',
			'Académico',
			'Personas',
			'Comunicación',
			'Permisos',
			'Ayuda',
			'Monitoreo',
			'Diagnóstico',
			'Herramientas',
		]);
	});

	it('Coordinador Académico: Académico primero', () => {
		const labels = topLabels('administrador', 'Coordinador Académico');

		expect(labels.slice(0, 3)).toEqual(['Académico', 'Asistencia', 'Comunicación']);
		expect(labels.slice(-3)).toEqual(['Monitoreo', 'Diagnóstico', 'Herramientas']);
	});

	it('Apoderado: asistencia y calendario antes que cursos', () => {
		expect(topLabels('apoderado', 'Apoderado')).toEqual([
			'Asistencia diaria',
			'Calendario',
			'Notificaciones',
			'Horarios',
			'Cursos',
		]);
	});

	it('el Directorio de personas vive en su propio grupo Personas', () => {
		const directorio = MENU_ITEMS.find((i) => i.route === '/intranet/admin/usuarios');

		expect(directorio?.group?.label).toBe('Personas');
	});

	it('entradas no listadas van al final, en orden alfabético', () => {
		const compare = compareGroupLabels('administrador');

		expect(['Zeta', 'Alfa', 'Pagos'].sort(compare)).toEqual(['Pagos', 'Alfa', 'Zeta']);
	});
});

describe('orden de páginas dentro de cada hub (frecuencia, no alfabético)', () => {
	it('Mi Aula: horario y cursos primero', () => {
		expect(hubLabels('estudiante', 'mi-aula', 'Estudiante')).toEqual(['Mi Horario', 'Mis Cursos', 'Mis Salones', 'Videoconferencias']);
		expect(hubLabels('profesor', 'mi-aula', 'Profesor')).toEqual(['Mi Horario', 'Mis Cursos', 'Mis Salones', 'Videoconferencias']);
	});

	it('Pagos: operación diaria primero y configuración al final', () => {
		expect(hubLabels('administrador', 'pagos', 'Administrador')).toEqual([
			'Panel de cobranza',
			'Registrar pago',
			'Meses pagados',
			'Estado de cuenta',
			'Sin dato',
			'Fichas',
			'Consistencia',
			'Configurar año',
			'Importar',
		]);
	});

	it('Asistencia: la diaria primero, luego gestión y al final lo de salud', () => {
		const labels = hubLabels('administrador', 'asistencia', 'Administrador');

		expect(labels[0]).toBe('Asistencia diaria');
		expect(labels[labels.length - 1]).toBe('Permisos Salud');
	});

	it('Comunicación agrupa calendario, notificaciones y eventos', () => {
		expect(hubLabels('administrador', 'comunicacion', 'Administrador')).toEqual([
			'Calendario',
			'Notificaciones',
			'Eventos',
		]);
	});

	it('el menú de búsqueda respeta el mismo orden dentro de Pagos', () => {
		const admin = buildModuloMenus(allCaps(), 'Administrador').find((m) => m.id === 'administrador');
		const pagos = admin?.searchItems.find((i) => i.label === 'Pagos');

		expect(pagos?.children?.map((c) => c.label)).toEqual([
			'Panel de cobranza',
			'Registrar pago',
			'Meses pagados',
			'Estado de cuenta',
			'Sin dato',
			'Fichas',
			'Configuración',
		]);
	});
});
