import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StorageService } from '@core/services/storage';
import { WalIdentityService } from './wal-identity.service';
import { WalEntry } from './models';

function entry(ownerKey?: string): WalEntry {
	return {
		id: 'e', timestamp: 1, operation: 'UPDATE', resourceType: 'x', endpoint: '/api/x',
		method: 'PUT', payload: {}, status: 'PENDING', retries: 0, maxRetries: 2, ownerKey,
	};
}

describe('WalIdentityService', () => {
	let user: { rol: string; entityId: number } | null;
	let service: WalIdentityService;

	beforeEach(() => {
		user = { rol: 'Profesor', entityId: 2 };
		TestBed.configureTestingModule({
			providers: [{ provide: StorageService, useValue: { getUser: vi.fn(() => user) } }],
		});
		service = TestBed.inject(WalIdentityService);
	});

	it('builds the owner key from role and entity id so equal ids with different roles differ', () => {
		expect(service.currentOwner()).toBe('Profesor:2');
		user = { rol: 'Director', entityId: 2 };
		expect(service.currentOwner()).toBe('Director:2');
	});

	it('treats entries without owner (legacy) as the current user\'s', () => {
		expect(service.classify(entry())).toBe('own');
	});

	it('accepts entries of the current user and flags those of another user as foreign', () => {
		expect(service.classify(entry('Profesor:2'))).toBe('own');
		expect(service.classify(entry('Profesor:1'))).toBe('foreign');
		expect(service.classify(entry('Director:2'))).toBe('foreign');
	});

	it('does not classify owned entries as sendable when nobody is logged in', () => {
		user = null;
		expect(service.currentOwner()).toBeNull();
		expect(service.classify(entry('Profesor:2'))).toBe('unowned-session');
	});
});
