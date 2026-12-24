import { describe, expect, it } from 'vitest';

import { MODULO_PRIMEROS_PASOS, moduloDe } from './faq-modulo';

const de = (capabilityCode: string | null | undefined) => moduloDe({ capabilityCode }).id;

describe('moduloDe', () => {
	it('una guía sin capability es de «Primeros pasos»', () => {
		expect(moduloDe({ capabilityCode: null })).toBe(MODULO_PRIMEROS_PASOS);
		expect(moduloDe({})).toBe(MODULO_PRIMEROS_PASOS);
	});

	it.each([
		['PAGOS_API_MANAGE', 'pagos'],
		['PAGOS_ESTUDIANTE_PAGE_API_VIEW', 'pagos'],
		['USUARIOS_API_MANAGE', 'personas'],
		['USUARIOS_EXPORT_CREDENCIALES_MANAGE', 'personas'],
		['CURSOS_PROFESOR_PAGE_VIEW', 'academico'],
		['REPORTES_RENDIMIENTO', 'academico'],
		['ASISTENCIA_ADMIN_PAGE_VIEW', 'asistencia'],
		['JUSTIFICACION_ASISTENCIA_API_APPROVE', 'asistencia'],
		['NOTIFICACIONES_API_SEND', 'comunicacion'],
		['FORO_ESTUDIANTE_PAGE_USE', 'comunicacion'],
		['AYUDA_FAQ_API_MANAGE', 'ayuda-sistema'],
	])('%s → %s', (code, modulo) => {
		expect(de(code)).toBe(modulo);
	});

	it('«Ver como» es de Permisos aunque empiece por USUARIOS', () => {
		expect(de('USUARIOS_API_IMPERSONATE')).toBe('permisos');
	});

	it('permisos de salud son de Asistencia, el resto de PERMISOS_ son de Permisos', () => {
		expect(de('PERMISOS_SALUD_PAGE_VIEW')).toBe('asistencia');
		expect(de('PERMISOS_ROL_API_MANAGE')).toBe('permisos');
	});

	it('una capability desconocida cae en «Ayuda y sistema»', () => {
		expect(de('ALGO_NUEVO_API_VIEW')).toBe('ayuda-sistema');
	});
});
