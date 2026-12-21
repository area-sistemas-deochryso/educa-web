import { describe, it, expect } from 'vitest';

import { accessFlags, accessLabel } from './capability-access';

describe('capability-access', () => {
	it('Read activates only read', () => {
		expect(accessFlags('Read')).toEqual({ read: true, write: false, linked: false });
		expect(accessLabel('Read')).toBe('Solo lectura');
	});

	it('Write activates only write', () => {
		expect(accessFlags('Write')).toEqual({ read: false, write: true, linked: false });
		expect(accessLabel('Write')).toBe('Solo escritura');
	});

	it('ReadWrite activates both and links them', () => {
		expect(accessFlags('ReadWrite')).toEqual({ read: true, write: true, linked: true });
		expect(accessLabel('ReadWrite')).toBe('Lectura y escritura');
	});

	it('null or undefined has no level', () => {
		expect(accessFlags(null)).toEqual({ read: false, write: false, linked: false });
		expect(accessFlags(undefined)).toEqual({ read: false, write: false, linked: false });
		expect(accessLabel(null)).toBe('Sin nivel');
	});
});
