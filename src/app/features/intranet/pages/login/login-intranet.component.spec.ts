// * Tests for LoginIntranetComponent — validates form, login flow, and state.
// #region Imports
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY, of, throwError } from 'rxjs';
import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';

import { LoginIntranetComponent } from './login-intranet.component';
import { AuthService, StorageService, SwService, UserPermissionsService } from '@core/services';
import { testProviders } from '@test';

// #endregion

/** Lets the test reassign members that the real service exposes as read-only. */
type Mutable<T> = { -readonly [K in keyof T]: T[K] };

// #region Tests
describe('LoginIntranetComponent', () => {
	let component: LoginIntranetComponent;
	let fixture: ComponentFixture<LoginIntranetComponent>;
	let authServiceMock: Mutable<Partial<AuthService>>;
	let routerMock: Partial<Router>;

	beforeEach(async () => {
		localStorage.clear();
		authServiceMock = {
			isAuthenticated: false,
			isBlocked: false,
			remainingAttempts: 3,
			loginAttempts: 0,
			accountLockRemainingSeconds: vi.fn().mockReturnValue(0),
			resetAttempts: vi.fn(),
			login: vi.fn().mockReturnValue(
				of({
					success: true,
					token: '',
					rol: 'Estudiante',
					nombreCompleto: 'Test User',
					entityId: 1,
					sedeId: 1,
					mensaje: 'Login exitoso',
				}),
			),
			getSessions: vi.fn().mockReturnValue(of([])),
		};

		routerMock = {
			navigate: vi.fn(),
			events: EMPTY,
		};

		await TestBed.configureTestingModule({
			imports: [LoginIntranetComponent],
			providers: [
				...testProviders,
				{ provide: AuthService, useValue: authServiceMock },
				{ provide: Router, useValue: routerMock },
				{ provide: SwService, useValue: { clearCache: vi.fn() } },
				{ provide: UserPermissionsService, useValue: { clear: vi.fn() } },
			],
		}).compileComponents();

		fixture = TestBed.createComponent(LoginIntranetComponent);
		component = fixture.componentInstance;
		await fixture.whenStable();
	});

	it('should create', () => {
		expect(component).toBeTruthy();
	});

	// #region Form initialization
	describe('form initialization', () => {
		it('should have a form with required controls', () => {
			expect(component.loginForm.contains('dni')).toBe(true);
			expect(component.loginForm.contains('password')).toBe(true);
			expect(component.loginForm.contains('rol')).toBe(true);
			expect(component.loginForm.contains('rememberMe')).toBe(true);
		});

		it('should have default values', () => {
			const formValue = component.loginForm.getRawValue();
			expect(formValue.dni).toBe('');
			expect(formValue.password).toBe('');
			expect(formValue.rol).toBe('Estudiante');
			expect(formValue.rememberMe).toBe(false);
		});
	});
	// #endregion

	// #region Form validation
	describe('form validation', () => {
		it('should be invalid when empty', () => {
			expect(component.loginForm.valid).toBe(false);
		});

		it('should be invalid with only dni', () => {
			component.loginForm.patchValue({ dni: '12345678' });
			expect(component.loginForm.valid).toBe(false);
		});

		it('should be valid with dni and password', () => {
			component.loginForm.patchValue({
				dni: '12345678',
				password: 'password123',
			});
			expect(component.loginForm.valid).toBe(true);
		});
	});
	// #endregion

	// #region onLogin
	describe('onLogin', () => {
		it('should not submit if form is invalid', () => {
			component.onLogin();

			expect(authServiceMock.login).not.toHaveBeenCalled();
			expect(component.showError()).toBe(true);
		});

		it('should call authService.login with valid form', () => {
			component.loginForm.patchValue({
				dni: '12345678',
				password: 'password123',
				rol: 'Estudiante',
				rememberMe: false,
			});

			component.onLogin();

			expect(authServiceMock.login).toHaveBeenCalledWith(
				'12345678',
				'password123',
				'Estudiante',
				false,
			);
		});

		it('should navigate to intranet on successful login', () => {
			component.loginForm.patchValue({
				dni: '12345678',
				password: 'password123',
			});

			component.onLogin();

			expect(routerMock.navigate).toHaveBeenCalledWith(['/intranet']);
		});

		it('should show error on failed login', () => {
			authServiceMock.login = vi.fn().mockReturnValue(
				of({
					success: false,
					token: '',
					rol: 'Estudiante',
					nombreCompleto: '',
					entityId: 0,
					sedeId: 0,
					mensaje: 'Credenciales inválidas',
				}),
			);

			component.loginForm.patchValue({
				dni: '12345678',
				password: 'wrongpassword',
			});

			component.onLogin();

			expect(component.showError()).toBe(true);
		});
	});
	// #endregion

	// #region State getters
	describe('state getters', () => {
		it('should return remainingAttempts from authService', () => {
			expect(component.remainingAttempts).toBe(3);
		});

		it('should return isBlocked from authService', () => {
			expect(component.isBlocked).toBe(false);
		});

		it('should compute isDisabled correctly', () => {
			expect(component.isDisabled).toBe(false);
		});

		it('should disable submit and show minutes when the account is locked by the server', () => {
			let locked = false;
			authServiceMock.accountLockRemainingSeconds = vi.fn().mockImplementation(() => (locked ? 600 : 0));
			authServiceMock.login = vi.fn().mockImplementation(() => {
				locked = true;
				return of({ success: false, token: '', rol: 'Estudiante', nombreCompleto: '', entityId: 0, sedeId: 0, mensaje: 'Demasiados intentos fallidos. Intenta de nuevo en 10 minutos.' });
			});
			component.loginForm.patchValue({ dni: '12345678', password: 'secret', rol: 'Estudiante' });

			component.onLogin();

			expect(component.errorMessage()).toContain('10 minutos');
			expect(component.isDisabled).toBe(true);
			// El bloqueo es de la cuenta: el envío se deshabilita, pero los campos siguen editables para cambiar de DNI.
			expect(component.areFieldsDisabled).toBe(false);

			component.onLogin();
			expect(authServiceMock.login).toHaveBeenCalledTimes(1);
		});

		it('should not keep the lock of another account when the form changes to an unlocked one', () => {
			authServiceMock.accountLockRemainingSeconds = vi
				.fn()
				.mockImplementation((dni: string) => (dni === '12345678' ? 600 : 0));
			authServiceMock.login = vi.fn().mockReturnValue(
				of({ success: false, token: '', rol: 'Estudiante', nombreCompleto: '', entityId: 0, sedeId: 0, mensaje: 'Demasiados intentos fallidos. Intenta de nuevo en 10 minutos.' }),
			);
			component.loginForm.patchValue({ dni: '12345678', password: 'secret', rol: 'Estudiante' });
			component.onLogin();
			expect(component.isDisabled).toBe(true);

			component.loginForm.patchValue({ dni: '87654321' });

			expect(component.isDisabled).toBe(false);
			expect(component.errorMessage()).toBe('');
		});
	});
	// #endregion

	// #region UI helpers
	describe('togglePasswordVisibility', () => {
		it('should toggle password visibility', () => {
			expect(component.showPassword()).toBe(false);

			component.togglePasswordVisibility();
			expect(component.showPassword()).toBe(true);

			component.togglePasswordVisibility();
			expect(component.showPassword()).toBe(false);
		});
	});

	describe('roles', () => {
		it('should have 7 available roles', () => {
			expect(component.roles.length).toBe(7);
		});

		it('should include all user roles', () => {
			const roleValues = component.roles.map((r) => r.value);
			expect(roleValues).toContain('Estudiante');
			expect(roleValues).toContain('Profesor');
			expect(roleValues).toContain('Director');
			expect(roleValues).toContain('Asistente Administrativo');
			expect(roleValues).toContain('Promotor');
			expect(roleValues).toContain('Coordinador Académico');
			expect(roleValues).toContain('Administrador');
		});
	});
	// #endregion

	// #region Wizard de rol (2 pasos)
	describe('role steps', () => {
		it('should start on the role step when no role is remembered', () => {
			expect(component.step()).toBe('role');
			expect(component.rememberedRole()).toBe(false);
		});

		it('should advance to credentials and persist the role on selectRole', () => {
			component.selectRole('Director');

			expect(component.loginForm.controls.rol.value).toBe('Director');
			expect(component.step()).toBe('credentials');
			expect(TestBed.inject(StorageService).getLoginLastRole()).toBe('Director');
		});

		it('should return to the role step on changeRole', () => {
			component.selectRole('Profesor');
			component.changeRole();

			expect(component.step()).toBe('role');
		});

		it('should skip to credentials when a last role is remembered', () => {
			TestBed.inject(StorageService).setLoginLastRole('Promotor');
			const newFixture = TestBed.createComponent(LoginIntranetComponent);
			newFixture.componentInstance.ngOnInit();

			expect(newFixture.componentInstance.step()).toBe('credentials');
			expect(newFixture.componentInstance.rememberedRole()).toBe(true);
			expect(newFixture.componentInstance.loginForm.controls.rol.value).toBe('Promotor');
		});

		it('should ignore an unknown stored role', () => {
			TestBed.inject(StorageService).setLoginLastRole('Hacker');
			const newFixture = TestBed.createComponent(LoginIntranetComponent);
			newFixture.componentInstance.ngOnInit();

			expect(newFixture.componentInstance.step()).toBe('role');
		});

		it('should group roles into primary and staff', () => {
			expect(component.primaryRoles.map((r) => r.value)).toEqual(['Estudiante', 'Profesor']);
			expect(component.staffRoles.length).toBe(5);
		});
	});
	// #endregion

	// #region Redirect if authenticated
	describe('redirect if already authenticated', () => {
		it('should redirect to intranet if already authenticated', () => {
			authServiceMock.isAuthenticated = true;

			const newFixture = TestBed.createComponent(LoginIntranetComponent);
			const newComponent = newFixture.componentInstance;
			newComponent.ngOnInit();

			expect(routerMock.navigate).toHaveBeenCalledWith(['/intranet']);
		});
	});
	// #endregion

	// #region Switcher quick-login
	describe('quickLogin', () => {
		const admin = { sessionId: 's-admin', rol: 'Administrador', nombreCompleto: 'Admin' } as never;
		const prof = { sessionId: 's-prof', rol: 'Profesor', nombreCompleto: 'Prof' } as never;

		beforeEach(() => {
			authServiceMock.switchSession = vi.fn().mockReturnValue(EMPTY);
			authServiceMock.removeSession = vi.fn();
			component.storedSessions.set([admin, prof]);
		});

		it('non-admin card switches with one click and no password', () => {
			component.quickLogin(prof);
			expect(authServiceMock.switchSession).toHaveBeenCalledWith('s-prof', undefined);
			expect(component.pendingAdminSession()).toBeNull();
		});

		it('admin card asks for a password instead of switching', () => {
			component.quickLogin(admin);
			expect(authServiceMock.switchSession).not.toHaveBeenCalled();
			expect(component.pendingAdminSession()).toBe(admin);
		});

		it('submits the password for admin and clears it afterwards on success', () => {
			authServiceMock.switchSession = vi.fn().mockReturnValue(of({}));
			component.quickLogin(admin);
			component.switchPassword.setValue('secret');
			// Avoid real navigation: only the call contract matters here.
			try { component.submitAdminPassword(); } catch { /* jsdom navigation */ }
			expect(authServiceMock.switchSession).toHaveBeenCalledWith('s-admin', 'secret');
			expect(component.switchPassword.value).toBe('');
		});

		it('INVALID_CREDENTIALS keeps the card and shows a message', () => {
			authServiceMock.switchSession = vi.fn().mockReturnValue(
				throwError(() => new HttpErrorResponse({ status: 401, error: { errorCode: 'INVALID_CREDENTIALS' } })),
			);
			component.quickLogin(admin);
			component.switchPassword.setValue('bad');
			component.submitAdminPassword();
			expect(component.storedSessions().length).toBe(2);
			expect(component.showError()).toBe(true);
			expect(component.pendingAdminSession()).toBe(admin);
			expect(component.switchPassword.value).toBe('');
		});

		it('ACCOUNT_LOCKED shows minutes from Retry-After and keeps the card', () => {
			authServiceMock.switchSession = vi.fn().mockReturnValue(
				throwError(
					() =>
						new HttpErrorResponse({
							status: 429,
							error: { errorCode: 'ACCOUNT_LOCKED' },
							headers: new HttpHeaders({ 'Retry-After': '900' }),
						}),
				),
			);
			component.quickLogin(admin);
			component.switchPassword.setValue('bad');
			component.submitAdminPassword();
			expect(component.errorMessage()).toContain('15 minutos');
			expect(component.storedSessions().length).toBe(2);
		});

		it('ACCOUNT_LOCKED refreshes the minutes every minute and re-enables submit at zero', () => {
			vi.useFakeTimers();
			try {
				authServiceMock.switchSession = vi.fn().mockReturnValue(
					throwError(
						() =>
							new HttpErrorResponse({
								status: 429,
								error: { errorCode: 'ACCOUNT_LOCKED' },
								headers: new HttpHeaders({ 'Retry-After': '120' }),
							}),
					),
				);
				component.quickLogin(admin);
				component.switchPassword.setValue('bad');
				component.submitAdminPassword();
				expect(component.errorMessage()).toContain('2 minutos');
				expect(component.switchLockSeconds()).toBeGreaterThan(0);

				vi.advanceTimersByTime(61_000);
				expect(component.errorMessage()).toContain('1 minuto');

				vi.advanceTimersByTime(60_000);
				expect(component.switchLockSeconds()).toBe(0);
				expect(component.showError()).toBe(false);
				expect(component.errorMessage()).toBe('');
			} finally {
				vi.useRealTimers();
			}
		});

		it('cancel clears the prompt and password', () => {
			component.quickLogin(admin);
			component.switchPassword.setValue('x');
			component.cancelAdminPassword();
			expect(component.pendingAdminSession()).toBeNull();
			expect(component.switchPassword.value).toBe('');
		});
	});
	// #endregion
});
// #endregion
