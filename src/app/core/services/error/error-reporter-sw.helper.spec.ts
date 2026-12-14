import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createSwRevalidationListener } from './error-reporter-sw.helper';

describe('createSwRevalidationListener', () => {
	let handler: ((event: MessageEvent) => void) | null = null;

	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date('2026-12-14T10:00:00Z'));
		handler = null;
		Object.defineProperty(navigator, 'serviceWorker', {
			configurable: true,
			value: {
				addEventListener: (_: string, h: (event: MessageEvent) => void) => { handler = h; },
				removeEventListener: vi.fn(),
			},
		});
	});

	afterEach(() => {
		vi.useRealTimers();
		Reflect.deleteProperty(navigator, 'serviceWorker');
	});

	it('pasa la URL por sanitizeUrl: sin tokens, sin pasar de 500 caracteres', () => {
		const buildPayload = vi.fn().mockReturnValue({ built: true });
		const savePending = vi.fn();
		createSwRevalidationListener(true, buildPayload, savePending);

		const longUrl = `https://educa.com.pe/api/data?token=secreto&q=${'a'.repeat(2000)}`;
		handler?.({ data: { type: 'REVALIDATION_FAILED', payload: { originalUrl: longUrl } } } as MessageEvent);

		const { url } = buildPayload.mock.calls[0][0] as { url: string };
		expect(url.length).toBeLessThanOrEqual(500);
		expect(url).not.toContain('secreto');
		expect(savePending).toHaveBeenCalledWith({ built: true });
	});
});
