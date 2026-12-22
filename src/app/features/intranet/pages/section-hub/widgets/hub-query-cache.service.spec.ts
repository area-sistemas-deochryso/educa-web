import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { of, throwError } from 'rxjs';

import { HubQueryCache } from './hub-query-cache.service';

describe('HubQueryCache', () => {
	const setup = () => TestBed.inject(HubQueryCache);

	it('reuses the value inside the TTL', () => {
		const cache = setup();
		const factory = vi.fn(() => of(1));
		cache.get('k1', factory).subscribe();
		cache.get('k1', factory).subscribe();
		expect(factory).toHaveBeenCalledTimes(1);
	});

	it('dedupes concurrent subscribers', () => {
		const cache = setup();
		const factory = vi.fn(() => of(2));
		const a = cache.get('k2', factory);
		const b = cache.get('k2', factory);
		a.subscribe();
		b.subscribe();
		expect(factory).toHaveBeenCalledTimes(1);
	});

	it('refetches with force and after invalidate, and never caches errors', () => {
		const cache = setup();
		const factory = vi.fn(() => of(3));
		cache.get('k3', factory).subscribe();
		cache.get('k3', factory, { force: true }).subscribe();
		expect(factory).toHaveBeenCalledTimes(2);
		cache.invalidate('k3');
		cache.get('k3', factory).subscribe();
		expect(factory).toHaveBeenCalledTimes(3);

		const failing = vi.fn(() => throwError(() => new Error('x')));
		cache.get('k4', failing).subscribe({ error: () => undefined });
		cache.get('k4', failing).subscribe({ error: () => undefined });
		expect(failing).toHaveBeenCalledTimes(2);
	});

	it('expires after the TTL', () => {
		const cache = setup();
		const factory = vi.fn(() => of(5));
		cache.get('k5', factory, { ttlMs: 0 }).subscribe();
		cache.get('k5', factory, { ttlMs: 0 }).subscribe();
		expect(factory).toHaveBeenCalledTimes(2);
	});
});
