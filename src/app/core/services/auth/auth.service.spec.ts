// * Tests for AuthService login/logout behavior (cookie-based auth).
// #region Imports
import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { of, throwError } from 'rxjs';

import { AuthService } from './auth.service';
import { AuthApiService } from './auth-api.service';
import { StorageService } from '../storage';
import { AuthUser, LoginResponse, StoredSession } from './auth.models';
import { UI_AUTH_MESSAGES } from '@app/shared/constants';
import { AuthStore } from '@core/store';
import { WalDbService } from '../wal/wal-db.service';

// #endregion

// #region Mocks
const _mockUser: AuthUser = {
	rol: 'Estudiante',
	nombreCompleto: 'Test User',
	entityId: 1,
	sedeId: 1,
};

const mockLoginSuccess: LoginResponse = {
	success: true,
	token: '',
	rol: 'Estudiante',
	nombreCompleto: 'Test User',
	entityId: 1,
	sedeId: 1,
	mensaje: 'Login exitoso',
};

const mockLoginFailure: LoginResponse = {
	success: false,
	token: '',
	rol: 'Estudiante',
	nombreCompleto: '',
	entityId: 0,
	sedeId: 0,
	mensaje: 'Credenciales inválidas',
};
// #endregion

// #region Tests
describe('AuthService', () => {
	let service: AuthService;
	let storageMock: Partial<StorageService>;
	let apiMock: Partial<AuthApiService>;
	let walDbMock: { clear: ReturnType<typeof vi.fn> };

	beforeEach(() => {
		storageMock = {
			hasUserInfo: vi.fn().mockReturnValue(false),
			getUser: vi.fn().mockReturnValue(null),
			setUser: vi.fn(),
			clearAuth: vi.fn(),
			clearPermisos: vi.fn(),
		};

		apiMock = {
			login: vi.fn().mockReturnValue(of(mockLoginSuccess)),
			logout: vi.fn().mockReturnValue(of(undefined)),
			getProfile: vi.fn().mockReturnValue(of(null)),
			warmup: vi.fn().mockReturnValue(of(undefined)),
			getSessions: vi.fn().mockReturnValue(of([])),
		};

		walDbMock = { clear: vi.fn().mockResolvedValue(undefined) };

		TestBed.configureTestingModule({
			providers: [
				AuthService,
				{ provide: WalDbService, useValue: walDbMock },
				{ provide: StorageService, useValue: storageMock },
				{ provide: AuthApiService, useValue: apiMock },
			],
		});

		service = TestBed.inject(AuthService);
	});

	it('should be created', () => {
		expect(service).toBeTruthy();
	});

	// #region Initial state
	describe('initial state', () => {
		it('should return false for isAuthenticated when no user info', () => {
			expect(service.isAuthenticated).toBe(false);
		});

		it('should return null for currentUser when no user stored', () => {
			expect(service.currentUser).toBeNull();
		});

		it('should start with 5 remaining attempts (same as the BE account lockout)', () => {
			expect(service.remainingAttempts).toBe(5);
		});

		it('should not be blocked initially', () => {
			expect(service.isBlocked).toBe(false);
		});
	});
	// #endregion

	// #region Login
	describe('login', () => {
		it('should login successfully and store user', () => {
			service.login('12345678', 'password', 'Estudiante').subscribe((response) => {
				expect(response.success).toBe(true);
			});

			expect(storageMock.setUser).toHaveBeenCalled();
			expect(service.isAuthenticated).toBe(true);
			expect(service.currentUser?.nombreCompleto).toBe('Test User');
		});

		it('should increment attempts on failed login', () => {
			apiMock.login = vi.fn().mockReturnValue(of(mockLoginFailure));

			service.login('12345678', 'wrong', 'Estudiante').subscribe();

			expect(service.loginAttempts).toBe(1);
			expect(service.remainingAttempts).toBe(4);
		});

		it('should lock login on 429 ACCOUNT_LOCKED, expose minutes and not call the API again', () => {
			const lockedError = new HttpErrorResponse({
				status: 429,
				error: { success: false, errorCode: 'ACCOUNT_LOCKED' },
				headers: new HttpHeaders({ 'Retry-After': '900' }),
			});
			apiMock.login = vi.fn().mockReturnValue(throwError(() => lockedError));
			let message = '';

			service.login('12345678', 'wrong', 'Estudiante').subscribe((r) => (message = r.mensaje));

			expect(message).toContain('15 minutos');
			expect(service.accountLockRemainingSeconds('12345678', 'Estudiante')).toBeGreaterThan(0);
			expect(service.loginAttempts).toBe(0);

			service.login('12345678', 'wrong', 'Estudiante').subscribe();
			expect(apiMock.login).toHaveBeenCalledTimes(1);
		});

		it('should lock per account: another DNI or role still reaches the API', () => {
			const lockedError = new HttpErrorResponse({
				status: 429,
				error: { success: false, errorCode: 'ACCOUNT_LOCKED' },
				headers: new HttpHeaders({ 'Retry-After': '900' }),
			});
			apiMock.login = vi.fn().mockReturnValue(throwError(() => lockedError));
			service.login('12345678', 'wrong', 'Estudiante').subscribe();

			expect(service.accountLockRemainingSeconds('12345678', 'Estudiante')).toBeGreaterThan(0);
			expect(service.accountLockRemainingSeconds('87654321', 'Estudiante')).toBe(0);
			expect(service.accountLockRemainingSeconds('12345678', 'Profesor')).toBe(0);

			apiMock.login = vi.fn().mockReturnValue(of(mockLoginFailure));
			service.login('87654321', 'wrong', 'Estudiante').subscribe();
			expect(apiMock.login).toHaveBeenCalledTimes(1);
		});

		it('should increment attempts on HTTP error', () => {
			apiMock.login = vi.fn().mockReturnValue(
				throwError(() => ({ error: { mensaje: 'Server error' } })),
			);

			service.login('12345678', 'wrong', 'Estudiante').subscribe((response) => {
				expect(response.success).toBe(false);
			});

			expect(service.loginAttempts).toBe(1);
		});

		it('should surface ProblemDetails detail from a 401', () => {
			apiMock.login = vi.fn().mockReturnValue(
				throwError(
					() =>
						new HttpErrorResponse({
							status: 401,
							error: { title: 'Unauthorized', status: 401, detail: 'DNI o contraseña incorrectos' },
						}),
				),
			);

			let mensaje: string | undefined;
			service.login('12345678', 'wrong', 'Estudiante').subscribe((response) => (mensaje = response.mensaje));

			expect(mensaje).toBe('DNI o contraseña incorrectos');
		});

		it('should fall back to generic login error when error has no detail', () => {
			apiMock.login = vi.fn().mockReturnValue(throwError(() => new HttpErrorResponse({ status: 500 })));

			let mensaje: string | undefined;
			service.login('12345678', 'wrong', 'Estudiante').subscribe((response) => (mensaje = response.mensaje));

			expect(mensaje).toBe(UI_AUTH_MESSAGES.loginError);
		});

		it('should block after 5 failed attempts', () => {
			apiMock.login = vi.fn().mockReturnValue(of(mockLoginFailure));

			for (let i = 0; i < 5; i++) {
				service.login('12345678', 'wrong', 'Estudiante').subscribe();
			}

			expect(service.isBlocked).toBe(true);
		});

		it('should return blocked message without calling API when blocked', () => {
			apiMock.login = vi.fn().mockReturnValue(of(mockLoginFailure));

			for (let i = 0; i < 5; i++) {
				service.login('12345678', 'wrong', 'Estudiante').subscribe();
			}

			// Reset mock to track the next call
			expect(apiMock.login).toBeDefined();
			if (apiMock.login) {
				vi.mocked(apiMock.login).mockClear();
			}

			service.login('12345678', 'password', 'Estudiante').subscribe((response) => {
				expect(response.success).toBe(false);
				expect(response.mensaje).toBeTruthy();
			});

			expect(apiMock.login).not.toHaveBeenCalled();
		});

		it('should reset attempts on successful login', () => {
			// Fail once
			apiMock.login = vi.fn().mockReturnValue(of(mockLoginFailure));
			service.login('12345678', 'wrong', 'Estudiante').subscribe();
			expect(service.loginAttempts).toBe(1);

			// Succeed
			apiMock.login = vi.fn().mockReturnValue(of(mockLoginSuccess));
			service.login('12345678', 'correct', 'Estudiante').subscribe();
			expect(service.loginAttempts).toBe(0);
		});
	});
	// #endregion

	// #region Logout
	describe('logout', () => {
		it('clears the offline WAL queue so the next user never inherits it', () => {
			service.logout();

			expect(walDbMock.clear).toHaveBeenCalledTimes(1);
		});

		it('still finishes logout when clearing the WAL queue fails', async () => {
			walDbMock.clear.mockRejectedValue(new Error('idb blocked'));

			expect(() => service.logout()).not.toThrow();
			await Promise.resolve();

			expect(storageMock.clearAuth).toHaveBeenCalled();
			expect(service.isAuthenticated).toBe(false);
		});

		it('should clear auth state on logout', () => {
			// Login first
			service.login('12345678', 'password', 'Estudiante').subscribe();

			service.logout();

			expect(storageMock.clearAuth).toHaveBeenCalled();
			expect(storageMock.clearPermisos).toHaveBeenCalled();
			expect(service.isAuthenticated).toBe(false);
			expect(service.currentUser).toBeNull();
		});

		it('should reset attempts on logout', () => {
			apiMock.login = vi.fn().mockReturnValue(of(mockLoginFailure));
			service.login('12345678', 'wrong', 'Estudiante').subscribe();
			expect(service.loginAttempts).toBe(1);

			service.logout();
			expect(service.loginAttempts).toBe(0);
		});
	});
	// #endregion

	// #region Reset attempts
	describe('resetAttempts', () => {
		it('should reset login attempts to zero', () => {
			apiMock.login = vi.fn().mockReturnValue(of(mockLoginFailure));
			service.login('12345678', 'wrong', 'Estudiante').subscribe();
			expect(service.loginAttempts).toBe(1);

			service.resetAttempts();
			expect(service.loginAttempts).toBe(0);
		});
	});
	// #endregion

	// #region verifyToken
	describe('verifyToken', () => {
		it('should return false when profile is null', () => {
			apiMock.getProfile = vi.fn().mockReturnValue(of(null));

			service.verifyToken().subscribe((isValid) => {
				expect(isValid).toBe(false);
			});
		});

		it('should return true when profile exists', () => {
			apiMock.getProfile = vi.fn().mockReturnValue(
				of({ dni: '12345678', rol: 'Estudiante', nombreCompleto: 'Test', entityId: '1', sedeId: '1' }),
			);

			service.verifyToken().subscribe((isValid) => {
				expect(isValid).toBe(true);
			});
		});
	});
	// #endregion

	// #region cambiarContrasena
	describe('cambiarContrasena', () => {
		it('should delegate to API and return message', () => {
			const dto = { contrasenaActual: 'old', nuevaContrasena: 'new' };
			apiMock.cambiarContrasena = vi.fn().mockReturnValue(of({ mensaje: 'Contraseña actualizada' }));

			service.cambiarContrasena(dto).subscribe((result) => {
				expect(result.mensaje).toBe('Contraseña actualizada');
			});

			expect(apiMock.cambiarContrasena).toHaveBeenCalledWith(dto);
		});
	});
	// #endregion

	// #region Sessions (Multi-User)
	describe('sessions', () => {
		const mockSession: StoredSession = {
			sessionId: 'sess-1',
			nombreCompleto: 'Director Test',
			rol: 'Director',
			entityId: 10,
			sedeId: 1,
		};

		it('should fetch sessions from API', () => {
			apiMock.getSessions = vi.fn().mockReturnValue(of([mockSession]));

			service.getSessions().subscribe((sessions) => {
				expect(sessions).toHaveLength(1);
				expect(sessions[0].nombreCompleto).toBe('Director Test');
			});
		});

		it('should update auth state on switchSession', () => {
			apiMock.switchSession = vi.fn().mockReturnValue(of(mockSession));

			service.switchSession('sess-1').subscribe();

			expect(service.isAuthenticated).toBe(true);
			expect(service.currentUser?.rol).toBe('Director');
			expect(service.currentUser?.entityId).toBe(10);
			expect(storageMock.setUser).toHaveBeenCalled();
		});

		it('switchSession also updates AuthStore (no stale boot-time user without reload)', () => {
			const authStore = TestBed.inject(AuthStore);
			apiMock.switchSession = vi.fn().mockReturnValue(of(mockSession));

			service.switchSession('sess-1').subscribe();

			expect(authStore.user()?.nombreCompleto).toBe('Director Test');
			expect(authStore.user()?.entityId).toBe(10);
			expect(authStore.isAuthenticated()).toBe(true);
		});

		it('logout clears AuthStore', () => {
			const authStore = TestBed.inject(AuthStore);
			apiMock.switchSession = vi.fn().mockReturnValue(of(mockSession));
			service.switchSession('sess-1').subscribe();

			service.logout();

			expect(authStore.user()).toBeNull();
			expect(authStore.isAuthenticated()).toBe(false);
		});

		it('forwards the password to the API when switching', () => {
			apiMock.switchSession = vi.fn().mockReturnValue(of(mockSession));

			service.switchSession('sess-1', 'pw').subscribe();

			expect(apiMock.switchSession).toHaveBeenCalledWith('sess-1', 'pw');
		});

		it('should delegate removeSession to API', () => {
			apiMock.deleteSession = vi.fn().mockReturnValue(of(undefined));

			service.removeSession('sess-1').subscribe();

			expect(apiMock.deleteSession).toHaveBeenCalledWith('sess-1');
		});
	});
	// #endregion
});
// #endregion
