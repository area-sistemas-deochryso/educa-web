import { describe, expect, it } from 'vitest';

import { ADMIN_BLOCKS, ADMIN_HOME_PRIORITIES, resolveAdminBlocks, type AdminBlockAccess } from './admin-home.priorities';

const allowAll: AdminBlockAccess = { hasCapability: () => true, isFlagEnabled: () => true };
const keysOf = (rol: string, access: AdminBlockAccess = allowAll) => resolveAdminBlocks(rol, access).map((b) => b.key);

describe('admin-home priorities', () => {
	it.each(Object.entries(ADMIN_HOME_PRIORITIES))('%s: respeta el orden declarado cuando tiene todo', (rol, expected) => {
		expect(keysOf(rol)).toEqual([...expected]);
	});

	it('Pagos y Asistencia van primero para todos salvo Coordinador (Asistencia primero) y Promotor (Pagos, Comunicación)', () => {
		expect(keysOf('Administrador').slice(0, 2)).toEqual(['pagos', 'asistencia']);
		expect(keysOf('Director').slice(0, 2)).toEqual(['pagos', 'asistencia']);
		expect(keysOf('Asistente Administrativo').slice(0, 2)).toEqual(['pagos', 'asistencia']);
		expect(keysOf('Coordinador Académico')[0]).toBe('asistencia');
		expect(keysOf('Promotor')[0]).toBe('pagos');
	});

	it('el administrador ve monitoreo, diagnóstico y permisos; los demás roles no', () => {
		expect(keysOf('Administrador')).toEqual(expect.arrayContaining(['monitoreo', 'diagnostico', 'permisos']));
		for (const rol of ['Director', 'Coordinador Académico', 'Asistente Administrativo', 'Promotor']) {
			expect(keysOf(rol)).not.toContain('monitoreo');
			expect(keysOf(rol)).not.toContain('diagnostico');
			expect(keysOf(rol)).not.toContain('permisos');
		}
	});

	it('todos los roles administrativos ven Personas si tienen USUARIOS_API_MANAGE, tras Académico/Comunicación cuando los tienen', () => {
		for (const rol of Object.keys(ADMIN_HOME_PRIORITIES)) {
			expect(keysOf(rol)).toContain('personas');
		}
		const director = keysOf('Director');
		expect(director.indexOf('personas')).toBeGreaterThan(director.indexOf('comunicacion'));
		const coordinador = keysOf('Coordinador Académico');
		expect(coordinador.indexOf('personas')).toBeGreaterThan(coordinador.indexOf('comunicacion'));
		const sinCapability: AdminBlockAccess = { ...allowAll, hasCapability: (c) => c !== 'USUARIOS_API_MANAGE' };
		expect(keysOf('Director', sinCapability)).not.toContain('personas');
	});

	it('oculta los bloques sin capability y el primero visible queda como primario', () => {
		const access: AdminBlockAccess = { ...allowAll, hasCapability: (c) => c !== 'PAGOS_API_MANAGE' };
		const blocks = resolveAdminBlocks('Director', access);
		expect(blocks.map((b) => b.key)).not.toContain('pagos');
		expect(blocks[0].key).toBe('asistencia');
		expect(blocks.map((b) => b.primary)).toEqual(blocks.map((_, i) => i === 0));
	});

	it('basta una capability de las fuentes del bloque', () => {
		const access: AdminBlockAccess = { ...allowAll, hasCapability: (c) => c === 'JUSTIFICACION_ASISTENCIA_API_APPROVE' };
		expect(keysOf('Director', access)).toEqual(['asistencia']);
	});

	it('oculta el bloque si el feature flag de la única fuente permitida está apagado', () => {
		const access: AdminBlockAccess = { hasCapability: (c) => c === 'SISTEMA_DB_DIAGNOSTICS_API_VIEW', isFlagEnabled: () => false };
		expect(keysOf('Administrador', access)).toEqual([]);
		expect(keysOf('Administrador', { ...access, isFlagEnabled: (f) => f === 'dbDiagnostics' })).toEqual(['diagnostico']);
	});

	it('rol desconocido o ausente no muestra bloques', () => {
		expect(resolveAdminBlocks('Estudiante', allowAll)).toEqual([]);
		expect(resolveAdminBlocks(undefined, allowAll)).toEqual([]);
	});

	it('cada clave de prioridad existe en el catálogo', () => {
		for (const keys of Object.values(ADMIN_HOME_PRIORITIES)) {
			for (const key of keys) expect(ADMIN_BLOCKS[key]).toBeDefined();
		}
	});
});
