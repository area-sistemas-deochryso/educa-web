// * Contract tests for xsrfNativeInterceptor.
// * Without X-XSRF-TOKEN the API rejects every cookie-session mutation with 403 CSRF_TOKEN_INVALID on native.
// #region Imports
import { HttpClient, HttpXsrfTokenExtractor, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Capacitor } from '@capacitor/core';
import { environment } from '@config/environment';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { xsrfNativeInterceptor } from './xsrf-native.interceptor';

// #endregion

// #region Tests
describe('xsrfNativeInterceptor', () => {
	const API = 'https://api.example.test';
	let http: HttpClient;
	let httpMock: HttpTestingController;
	let token: string | null;
	let originalApiUrl: string;

	function setup(native: boolean): void {
		vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(native);
		TestBed.configureTestingModule({
			providers: [
				provideHttpClient(withInterceptors([xsrfNativeInterceptor])),
				provideHttpClientTesting(),
				{ provide: HttpXsrfTokenExtractor, useValue: { getToken: () => token } },
			],
		});
		http = TestBed.inject(HttpClient);
		httpMock = TestBed.inject(HttpTestingController);
	}

	beforeEach(() => {
		token = 'csrf-123';
		originalApiUrl = environment.apiUrl;
		(environment as { apiUrl: string }).apiUrl = API;
	});

	afterEach(() => {
		httpMock.verify();
		(environment as { apiUrl: string }).apiUrl = originalApiUrl;
		vi.restoreAllMocks();
	});

	describe('on native', () => {
		beforeEach(() => setup(true));

		it('adds X-XSRF-TOKEN to mutations sent to the API origin', () => {
			for (const method of ['POST', 'PUT', 'PATCH', 'DELETE'] as const) {
				http.request(method, `${API}/api/Auth/switch-session/abc`, { body: {} }).subscribe();
				const req = httpMock.expectOne(`${API}/api/Auth/switch-session/abc`);
				expect(req.request.headers.get('X-XSRF-TOKEN')).toBe('csrf-123');
				req.flush({});
			}
		});

		it('does not add the header to safe methods', () => {
			http.get(`${API}/api/Auth/sessions`).subscribe();
			const req = httpMock.expectOne(`${API}/api/Auth/sessions`);
			expect(req.request.headers.has('X-XSRF-TOKEN')).toBe(false);
			req.flush({});
		});

		it('never sends the token to a third-party origin', () => {
			http.post('https://third-party.example/collect', {}).subscribe();
			const req = httpMock.expectOne('https://third-party.example/collect');
			expect(req.request.headers.has('X-XSRF-TOKEN')).toBe(false);
			req.flush({});
		});

		it('keeps a header that is already set', () => {
			http.post(`${API}/api/x`, {}, { headers: { 'X-XSRF-TOKEN': 'explicit' } }).subscribe();
			const req = httpMock.expectOne(`${API}/api/x`);
			expect(req.request.headers.get('X-XSRF-TOKEN')).toBe('explicit');
			req.flush({});
		});

		it('sends the request untouched when there is no token cookie', () => {
			token = null;
			http.post(`${API}/api/Auth/login`, {}).subscribe();
			const req = httpMock.expectOne(`${API}/api/Auth/login`);
			expect(req.request.headers.has('X-XSRF-TOKEN')).toBe(false);
			req.flush({});
		});
	});

	describe('on web', () => {
		beforeEach(() => setup(false));

		it('does nothing (Angular same-origin XSRF handling covers it)', () => {
			http.post(`${API}/api/x`, {}).subscribe();
			const req = httpMock.expectOne(`${API}/api/x`);
			expect(req.request.headers.has('X-XSRF-TOKEN')).toBe(false);
			req.flush({});
		});
	});
});
// #endregion
