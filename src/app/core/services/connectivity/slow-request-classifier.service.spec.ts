// * Tests for SlowRequestClassifier — separa lentitud real del endpoint de cold-start y falta de red.
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
	BACKEND_WAKE_PROBE_MS,
	SLOW_REQUEST_THRESHOLD_MS,
	SlowRequestClassifier,
	decideVerdict,
} from './slow-request-classifier.service';

describe('decideVerdict', () => {
	it.each([
		{ online: false, probe: { reachable: true, durationMs: 100 }, expected: 'offline' },
		{ online: false, probe: { reachable: false, durationMs: 8000 }, expected: 'offline' },
		{ online: true, probe: { reachable: false, durationMs: 8000 }, expected: 'backend-wake' },
		{ online: true, probe: { reachable: true, durationMs: BACKEND_WAKE_PROBE_MS }, expected: 'backend-wake' },
		{ online: true, probe: { reachable: true, durationMs: 9000 }, expected: 'backend-wake' },
		{ online: true, probe: { reachable: true, durationMs: BACKEND_WAKE_PROBE_MS - 1 }, expected: 'slow-endpoint' },
		{ online: true, probe: { reachable: true, durationMs: 450 }, expected: 'slow-endpoint' },
	])('online=$online probe=$probe → $expected', ({ online, probe, expected }) => {
		expect(decideVerdict(online, probe)).toBe(expected);
	});
});

describe('SlowRequestClassifier', () => {
	let classifier: SlowRequestClassifier;
	let fetchMock: ReturnType<typeof vi.fn>;
	let clock = 0;

	/** El próximo sondeo responde tras `ms` (reloj simulado); `null` simula un fallo de red. */
	function probeRespondsIn(ms: number | null): void {
		fetchMock.mockImplementation(
			() =>
				new Promise((resolve, reject) => {
					setTimeout(() => {
						if (ms === null) {
							reject(new TypeError('network'));
						} else {
							clock += ms;
							resolve(new Response(null, { status: 200 }));
						}
					}, ms ?? 50);
				}),
		);
	}

	beforeEach(() => {
		vi.useFakeTimers();
		clock = 0;
		vi.spyOn(performance, 'now').mockImplementation(() => clock);
		vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
		fetchMock = vi.fn();
		vi.stubGlobal('fetch', fetchMock);
		TestBed.configureTestingModule({});
		classifier = TestBed.inject(SlowRequestClassifier);
	});

	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	it('una petición rápida no sondea el backend', async () => {
		const watch = classifier.watch();
		await vi.advanceTimersByTimeAsync(SLOW_REQUEST_THRESHOLD_MS - 500);
		watch.dispose();
		await vi.advanceTimersByTimeAsync(10_000);

		expect(fetchMock).not.toHaveBeenCalled();
	});

	it('si el backend contesta rápido mientras la petición sigue colgada, la lentitud es del endpoint', async () => {
		probeRespondsIn(400);
		const watch = classifier.watch();

		await vi.advanceTimersByTimeAsync(SLOW_REQUEST_THRESHOLD_MS);
		expect(fetchMock).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(6_000); // la petición real termina a los 8 s

		await expect(watch.settle()).resolves.toBe('slow-endpoint');
	});

	it('si el backend tampoco contesta a tiempo es cold-start, aunque responda al final', async () => {
		probeRespondsIn(9_000);
		const watch = classifier.watch();

		await vi.advanceTimersByTimeAsync(SLOW_REQUEST_THRESHOLD_MS + 9_000);

		await expect(watch.settle()).resolves.toBe('backend-wake');
	});

	it('si el sondeo falla con red presente es cold-start o reinicio', async () => {
		probeRespondsIn(null);
		const watch = classifier.watch();

		await vi.advanceTimersByTimeAsync(SLOW_REQUEST_THRESHOLD_MS + 100);

		await expect(watch.settle()).resolves.toBe('backend-wake');
	});

	it('sin red del navegador el veredicto es offline', async () => {
		vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
		probeRespondsIn(null);
		const watch = classifier.watch();

		await vi.advanceTimersByTimeAsync(SLOW_REQUEST_THRESHOLD_MS + 100);

		await expect(watch.settle()).resolves.toBe('offline');
	});

	it('varias peticiones lentas a la vez comparten un solo sondeo', async () => {
		probeRespondsIn(300);
		const first = classifier.watch();
		const second = classifier.watch();
		const third = classifier.watch();

		await vi.advanceTimersByTimeAsync(SLOW_REQUEST_THRESHOLD_MS + 500);

		expect(fetchMock).toHaveBeenCalledTimes(1);
		await expect(Promise.all([first.settle(), second.settle(), third.settle()])).resolves.toEqual([
			'slow-endpoint',
			'slow-endpoint',
			'slow-endpoint',
		]);
	});

	it('si la petición termina lenta justo antes de que corra el temporizador, settle sondea en ese momento', async () => {
		probeRespondsIn(300);
		const watch = classifier.watch();
		await vi.advanceTimersByTimeAsync(100);

		const verdict = watch.settle();
		await vi.advanceTimersByTimeAsync(300);

		await expect(verdict).resolves.toBe('slow-endpoint');
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	it('verdictNow sondea y reutiliza el resultado reciente', async () => {
		probeRespondsIn(200);
		const first = classifier.verdictNow();
		await vi.advanceTimersByTimeAsync(200);
		await expect(first).resolves.toBe('slow-endpoint');

		await expect(classifier.verdictNow()).resolves.toBe('slow-endpoint');
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});
});
