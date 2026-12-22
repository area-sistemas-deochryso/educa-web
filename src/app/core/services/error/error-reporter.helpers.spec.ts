import { describe, expect, it } from 'vitest';

import { conformPayload, sanitizePayload, sanitizeUrl } from './error-reporter.helpers';
import { ERROR_REPORT_LIMITS, type ErrorReportPayload } from './error-reporter.models';

function payload(over: Partial<ErrorReportPayload> = {}): ErrorReportPayload {
	return {
		correlationId: null, origen: 'FRONTEND', mensaje: 'm', stackTrace: null, url: '/x',
		httpMethod: null, httpStatus: null, errorCode: null, severidad: 'ERROR', plataforma: 'WEB',
		userAgent: 'ua', sourceLocation: null, requestBody: null, responseBody: null,
		breadcrumbs: [], clientEnvironment: null, ...over,
	};
}

describe('conformPayload', () => {
	it('recorta cada campo de texto a su límite del DTO', () => {
		const out = conformPayload(payload({
			correlationId: 'c'.repeat(80), mensaje: 'm'.repeat(510), stackTrace: 's'.repeat(5000),
			url: 'u'.repeat(2000), httpMethod: 'GET'.repeat(5), errorCode: 'e'.repeat(80),
			userAgent: 'a'.repeat(900), sourceLocation: 'l'.repeat(900), requestBody: 'r'.repeat(5000),
			responseBody: 'p'.repeat(3000), clientEnvironment: 'x'.repeat(3000),
		}));
		const L = ERROR_REPORT_LIMITS;
		expect(out.correlationId?.length).toBe(L.correlationId);
		expect(out.mensaje.length).toBe(L.mensaje);
		expect(out.stackTrace?.length).toBe(L.stackTrace);
		expect(out.url.length).toBe(L.url);
		expect(out.httpMethod?.length).toBe(L.httpMethod);
		expect(out.errorCode?.length).toBe(L.errorCode);
		expect(out.userAgent.length).toBe(L.userAgent);
		expect(out.sourceLocation?.length).toBe(L.sourceLocation);
		expect(out.requestBody?.length).toBe(L.requestBody);
		expect(out.responseBody?.length).toBe(L.responseBody);
		expect(out.clientEnvironment?.length).toBe(L.clientEnvironment);
	});

	it('rellena los Required cuando llegan vacíos', () => {
		const out = conformPayload(payload({ mensaje: '  ', url: '', userAgent: '' }));
		expect(out.mensaje.trim()).not.toBe('');
		expect(out.url).toBe('/');
		expect(out.userAgent).not.toBe('');
	});

	it('normaliza severidad y plataforma inválidas', () => {
		const out = conformPayload(payload({
			severidad: 'FATAL' as ErrorReportPayload['severidad'],
			plataforma: 'DESKTOP' as ErrorReportPayload['plataforma'],
		}));
		expect(out.severidad).toBe('ERROR');
		expect(out.plataforma).toBe('WEB');
	});

	it('limita los breadcrumbs a 30 y recorta cada uno', () => {
		const crumb = { tipo: 't'.repeat(50), descripcion: 'd'.repeat(900), ruta: 'r'.repeat(400), timestamp: 1, metadata: 'm'.repeat(900) };
		const out = conformPayload(payload({ breadcrumbs: Array.from({ length: 40 }, () => crumb) }));
		expect(out.breadcrumbs.length).toBe(30);
		expect(out.breadcrumbs[0]).toEqual({
			tipo: 't'.repeat(30), descripcion: 'd'.repeat(500), ruta: 'r'.repeat(200), timestamp: 1, metadata: 'm'.repeat(500),
		});
	});

	it('deja intacto un payload que ya cumple', () => {
		const ok = payload({ mensaje: 'HTTP 500: /api/x', stackTrace: 'at foo' });
		expect(conformPayload(ok)).toEqual(ok);
	});
});

describe('sanitizePayload', () => {
	it('enmascara los campos de cambio de contrasena (CambiarContrasenaRequest)', () => {
		const result = sanitizePayload({ contrasenaActual: 'Vieja123', nuevaContrasena: 'Nueva456', nombre: 'Ana' });
		expect(result).not.toContain('Vieja123');
		expect(result).not.toContain('Nueva456');
		expect(JSON.parse(result as string)).toEqual({ contrasenaActual: '***', nuevaContrasena: '***', nombre: 'Ana' });
	});

	it('enmascara variantes anidadas y con acento', () => {
		const result = sanitizePayload({ data: [{ newPassword: 'a', 'Contraseña2': 'b', claveNueva: 'c', apiToken: 'd' }] });
		expect(result).not.toMatch(/"[abcd]"/);
	});

	it('no devuelve crudo un cuerpo no JSON: enmascara key=valor', () => {
		const result = sanitizePayload('usuario=ana&password=Secreta1&nuevaContrasena=Otra2');
		expect(result).not.toContain('Secreta1');
		expect(result).not.toContain('Otra2');
		expect(result).toContain('usuario=ana');
	});

	it('enmascara Bearer tokens en texto libre', () => {
		expect(sanitizePayload('fallo con Bearer abc.def.ghi en header')).not.toContain('abc.def.ghi');
	});
});

describe('sanitizeUrl', () => {
	it('enmascara query params sensibles por patron', () => {
		expect(sanitizeUrl('/api/x?nuevaContrasena=zzz&page=2', true)).not.toContain('zzz');
	});
});
