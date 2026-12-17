import { afterEach, describe, expect, it, vi } from 'vitest';
import { PrejoinMediaService, clasificarFalla, detenerPistas, mensajeFalla } from './prejoin-media.service';

function mockMediaDevices(getUserMedia: unknown): void {
	Object.defineProperty(navigator, 'mediaDevices', {
		value: getUserMedia === undefined ? undefined : { getUserMedia },
		configurable: true,
	});
}

describe('clasificarFalla', () => {
	it.each([
		['NotAllowedError', 'denegado'],
		['SecurityError', 'denegado'],
		['NotFoundError', 'sin-dispositivo'],
		['OverconstrainedError', 'sin-dispositivo'],
		['NotReadableError', 'ocupado'],
		['Otro', 'no-disponible'],
	])('%s → %s', (name, esperado) => {
		expect(clasificarFalla({ name })).toBe(esperado);
	});

	it('tolera un error sin forma', () => {
		expect(clasificarFalla(null)).toBe('no-disponible');
	});
});

describe('mensajeFalla', () => {
	it('dice qué hacer y que se puede entrar sin el medio', () => {
		expect(mensajeFalla('video', 'denegado')).toContain('entra sin cámara');
		expect(mensajeFalla('audio', 'sin-dispositivo')).toContain('entrar sin micrófono');
		expect(mensajeFalla('video', 'denegado')).toContain('bloqueó la cámara');
		expect(mensajeFalla('audio', 'denegado')).toContain('bloqueó el micrófono');
		expect(mensajeFalla('video', 'sin-dispositivo')).toContain('una cámara');
		expect(mensajeFalla('video', 'ocupado')).toMatch(/^La cámara está en uso/);
	});
});

describe('PrejoinMediaService', () => {
	afterEach(() => mockMediaDevices(undefined));

	it('devuelve el stream cuando el navegador lo concede', async () => {
		const stream = {} as MediaStream;
		const gum = vi.fn().mockResolvedValue(stream);
		mockMediaDevices(gum);

		const r = await new PrejoinMediaService().solicitar('video');

		expect(r).toEqual({ ok: true, stream });
		expect(gum).toHaveBeenCalledWith({ video: true });
	});

	it('clasifica el permiso negado sin lanzar', async () => {
		mockMediaDevices(vi.fn().mockRejectedValue({ name: 'NotAllowedError' }));
		expect(await new PrejoinMediaService().solicitar('audio')).toEqual({ ok: false, falla: 'denegado' });
	});

	it('sin API de medios no rompe', async () => {
		mockMediaDevices(undefined);
		expect(await new PrejoinMediaService().solicitar('video')).toEqual({ ok: false, falla: 'no-disponible' });
	});

	it('detenerPistas detiene todas y acepta null', () => {
		const stop = vi.fn();
		detenerPistas({ getTracks: () => [{ stop }, { stop }] } as unknown as MediaStream);
		detenerPistas(null);
		expect(stop).toHaveBeenCalledTimes(2);
	});
});
