import { describe, expect, it } from 'vitest';

import {
	OUTBOX_BACKOFF_MAX_MS, OUTBOX_FLUSH_MAX_PER_MINUTE, OUTBOX_MAX_ATTEMPTS, OUTBOX_TTL_MS,
	classifyFlushError, consumeFlushBudget, isExpired, isRetryableStatus, nextMetaAfterFailure,
} from './error-reporter-outbox-policy.helper';

describe('outbox policy', () => {
	describe('classifyFlushError', () => {
		it.each([400, 401, 403, 404, 413, 422])('descarta %i', (status) => {
			expect(classifyFlushError(status)).toBe('discard');
		});
		it('429 descarta y corta el ciclo', () => {
			expect(classifyFlushError(429)).toBe('discard-and-stop');
		});
		it.each([0, 408, 500, 502, 503, 504, undefined])('conserva %s', (status) => {
			expect(classifyFlushError(status)).toBe('keep');
			expect(isRetryableStatus(status)).toBe(true);
		});
	});

	describe('nextMetaAfterFailure', () => {
		const base = { queuedAt: 0, attempts: 0, nextAttemptAt: 0 };

		it('incrementa intentos y agenda con backoff creciente', () => {
			const first = nextMetaAfterFailure(base, 1_000) ?? base;
			const second = nextMetaAfterFailure(first, 1_000);
			expect(first.attempts).toBe(1);
			expect(second?.nextAttemptAt ?? 0).toBeGreaterThan(first.nextAttemptAt);
		});

		it('el backoff no supera el tope', () => {
			const meta = nextMetaAfterFailure({ ...base, attempts: OUTBOX_MAX_ATTEMPTS - 2 }, 0);
			expect(meta?.nextAttemptAt).toBeLessThanOrEqual(OUTBOX_BACKOFF_MAX_MS);
		});

		it('devuelve null al alcanzar el tope de intentos', () => {
			expect(nextMetaAfterFailure({ ...base, attempts: OUTBOX_MAX_ATTEMPTS - 1 }, 0)).toBeNull();
		});
	});

	describe('isExpired', () => {
		it('vence exactamente al cumplir el TTL', () => {
			const meta = { queuedAt: 0, attempts: 0, nextAttemptAt: 0 };
			expect(isExpired(meta, OUTBOX_TTL_MS - 1)).toBe(false);
			expect(isExpired(meta, OUTBOX_TTL_MS)).toBe(true);
		});
	});

	describe('consumeFlushBudget', () => {
		it('permite el máximo por minuto y bloquea el siguiente', () => {
			const ts: number[] = [];
			for (let i = 0; i < OUTBOX_FLUSH_MAX_PER_MINUTE; i++) expect(consumeFlushBudget(ts, 1_000)).toBe(true);
			expect(consumeFlushBudget(ts, 1_000)).toBe(false);
		});

		it('libera cupo cuando la ventana de 1 minuto pasa', () => {
			const ts: number[] = [];
			for (let i = 0; i < OUTBOX_FLUSH_MAX_PER_MINUTE; i++) consumeFlushBudget(ts, 0);
			expect(consumeFlushBudget(ts, 60_000)).toBe(true);
		});
	});
});
