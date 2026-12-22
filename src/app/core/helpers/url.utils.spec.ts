import { afterEach, describe, expect, it, vi } from 'vitest';
import { isHttpUrl, isInternalPath, safeWindowOpen, toSafeInternalPath, toSafeUrl } from './url.utils';

describe('url.utils', () => {
	afterEach(() => vi.restoreAllMocks());

	it('accepts only http(s) absolute urls', () => {
		expect(isHttpUrl('https://educa.com.pe/a')).toBe(true);
		expect(isHttpUrl('javascript:alert(1)')).toBe(false);
		expect(isHttpUrl('data:text/html,x')).toBe(false);
		expect(isHttpUrl('')).toBe(false);
	});

	it('accepts only single-slash internal paths', () => {
		expect(isInternalPath('/intranet/home')).toBe(true);
		expect(isInternalPath('//evil.com')).toBe(false);
		expect(isInternalPath('/\\evil.com')).toBe(false);
		expect(isInternalPath('intranet/home')).toBe(false);
	});

	it('toSafeUrl / toSafeInternalPath filter unsafe values', () => {
		expect(toSafeUrl(' /intranet/x ')).toBe('/intranet/x');
		expect(toSafeUrl('javascript:alert(1)')).toBeNull();
		expect(toSafeInternalPath('https://a.com')).toBeNull();
	});

	it('safeWindowOpen opens with noopener and refuses unsafe urls', () => {
		const spy = vi.spyOn(window, 'open').mockReturnValue(null);
		expect(safeWindowOpen('javascript:alert(1)')).toBe(false);
		expect(spy).not.toHaveBeenCalled();
		expect(safeWindowOpen('https://a.com')).toBe(true);
		expect(spy).toHaveBeenCalledWith('https://a.com', '_blank', 'noopener,noreferrer');
	});
});
