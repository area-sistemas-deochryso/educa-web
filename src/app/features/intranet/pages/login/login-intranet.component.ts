/* eslint-disable max-lines -- Razón: el flujo de quick-login con contraseña de Administrador (diálogo + manejo de ACCOUNT_LOCKED/INVALID_CREDENTIALS) vive en el mismo componente que la sesión rápida; partirlo excede el alcance del paquete F6. */
import { AppValidators, LoginFormGroup } from '@intranet-shared/validators';
import {
	AuthService,
	StoredSession,
	SwService,
	UserPermissionsService,
	UserRole,
} from '@core/services';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import {
	LoginButtonComponent,
	LoginErrorMessageComponent,
	LoginHeaderComponent,
	LoginInputComponent,
	LoginOptionsComponent,
	LoginRoleSelectorComponent,
	RolOption,
} from '@intranet-shared/components/login';
import { FormErrorComponent } from '@intranet-shared/components/form-error';

import { Router } from '@angular/router';

import { DigitsOnlyInputDirective, UppercaseInputDirective } from '@intranet-shared/directives';
import { InitialsPipe } from '@intranet-shared/pipes';
import { TrackClickDirective, TrackSubmitDirective } from '@shared/directives';
import { logger } from '@core/helpers';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { UI_AUTH_MESSAGES, UI_LOGIN_MESSAGES } from '@app/shared/constants';
import { EduAvatar, EduInputText, EduSelect, EduToggle, EduTooltip } from '@edu-ui';

@Component({
	selector: 'app-login-intranet',
	changeDetection: ChangeDetectionStrategy.OnPush,
	imports: [
		ReactiveFormsModule,
		EduAvatar,
		EduInputText,
		EduToggle,
		EduTooltip,
		EduSelect,
		FormErrorComponent,
		LoginHeaderComponent,
		LoginErrorMessageComponent,
		LoginInputComponent,
		LoginRoleSelectorComponent,
		LoginOptionsComponent,
		LoginButtonComponent,
		UppercaseInputDirective,
		DigitsOnlyInputDirective,
		InitialsPipe,
		TrackClickDirective,
		TrackSubmitDirective,
	],
	templateUrl: './login-intranet.component.html',
	styleUrl: './login-intranet.component.scss',
})
export class LoginIntranetComponent implements OnInit {
	// #region Dependencias
	private fb = inject(FormBuilder);
	private router = inject(Router);
	private authService = inject(AuthService);
	private userPermissionsService = inject(UserPermissionsService);
	private swService = inject(SwService);
	private destroyRef = inject(DestroyRef);
	// #endregion

	// #region Form y estado
	loginForm: LoginFormGroup = this.fb.group({
		dni: this.fb.nonNullable.control('', [Validators.required, AppValidators.dni()]),
		password: this.fb.nonNullable.control('', [Validators.required, Validators.minLength(4)]),
		rol: this.fb.nonNullable.control<UserRole>('Estudiante'),
		rememberMe: this.fb.nonNullable.control(false),
	});

	// * UI state signals
	errorMessage = signal('');
	showError = signal(false);
	isLoading = signal(false);
	showPassword = signal(false);
	showLoginForm = signal(false);

	// * Stored sessions for quick-login (server-side, no passwords exposed).
	storedSessions = signal<StoredSession[]>([]);

	/** Tarjeta de Administrador a la espera de contraseña (null = sin diálogo). */
	pendingAdminSession = signal<StoredSession | null>(null);
	/** Contraseña solo en memoria del control; se limpia al enviar o cancelar. Nunca se persiste ni se registra. */
	switchPassword = new FormControl('', { nonNullable: true, validators: [Validators.required] });

	roles: RolOption[] = [
		{ label: 'Estudiante', value: 'Estudiante' },
		{ label: 'Profesor', value: 'Profesor' },
		{ label: 'Asistente Administrativo', value: 'Asistente Administrativo' },
		{ label: 'Coordinador Académico', value: 'Coordinador Académico' },
		{ label: 'Promotor', value: 'Promotor' },
		{ label: 'Director', value: 'Director' },
		{ label: 'Administrador', value: 'Administrador' },
	];
	// #endregion

	// #region Lifecycle
	ngOnInit(): void {
		// ! If already authenticated, skip login UI entirely.
		if (this.authService.isAuthenticated) {
			this.router.navigate(['/intranet']);
			return;
		}
		this.destroyRef.onDestroy(() => this.stopLockTimer());
		this.authService.resetAttempts();
		this.syncAccountLock();
		this.loadStoredSessions();
	}

	private loadStoredSessions(): void {
		this.authService
			.getSessions()
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (sessions) => {
					this.storedSessions.set(sessions);
					if (sessions.length > 0) {
						this.loginForm.patchValue({ rol: sessions[0].rol as UserRole });
					} else {
						// No stored sessions → show form directly
						this.showLoginForm.set(true);
					}
				},
				error: () => {
					// API error → show form as fallback
					this.showLoginForm.set(true);
				},
			});
	}

	/**
	 * Quick-login using a stored server session.
	 * On error: removes the dead session from UI and reloads from server.
	 */
	quickLogin(session: StoredSession): void {
		// * Solo Administrador exige contraseña; el resto entra con un clic.
		if (session.rol === 'Administrador') {
			this.switchPassword.reset('');
			this.errorMessage.set('');
			this.showError.set(false);
			this.pendingAdminSession.set(session);
			return;
		}
		this.performSwitch(session);
	}

	submitAdminPassword(): void {
		const session = this.pendingAdminSession();
		if (!session || this.isLoading()) return;
		if (this.switchPassword.invalid) {
			this.switchPassword.markAsTouched();
			return;
		}
		const password = this.switchPassword.value;
		this.performSwitch(session, password);
	}

	cancelAdminPassword(): void {
		this.switchPassword.reset('');
		this.pendingAdminSession.set(null);
		this.showError.set(false);
		this.errorMessage.set('');
	}

	private performSwitch(session: StoredSession, password?: string): void {
		this.isLoading.set(true);
		this.showError.set(false);

		this.authService
			.switchSession(session.sessionId, password)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: () => {
					this.switchPassword.reset('');
					this.pendingAdminSession.set(null);
					this.swService.clearCache();
					this.userPermissionsService.clear();
					window.location.href = '/intranet';
				},
				error: (err: HttpErrorResponse) => {
					this.isLoading.set(false);
					this.handleQuickLoginError(err, session);
				},
			});
	}

	private handleQuickLoginError(err: HttpErrorResponse, session: StoredSession): void {
		const errorCode = err.error?.errorCode;

		// * Errores de credencial/bloqueo: la tarjeta sigue vigente, no se elimina.
		if (err.status === 429 && errorCode === 'ACCOUNT_LOCKED') {
			const retryAfter = Number(err.headers?.get('Retry-After'));
			const seconds = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : 15 * 60;
			this.switchPassword.reset('');
			this.errorMessage.set(UI_AUTH_MESSAGES.accountLocked(Math.max(1, Math.ceil(seconds / 60))));
			this.showError.set(true);
			return;
		}
		if (err.status === 401 && errorCode === 'SWITCH_PASSWORD_REQUIRED') {
			this.switchPassword.reset('');
			this.pendingAdminSession.set(session);
			this.errorMessage.set(UI_AUTH_MESSAGES.switchPasswordRequired);
			this.showError.set(true);
			return;
		}
		if (err.status === 401 && errorCode === 'INVALID_CREDENTIALS') {
			this.switchPassword.reset('');
			this.errorMessage.set(UI_AUTH_MESSAGES.switchInvalidPassword);
			this.showError.set(true);
			return;
		}

		this.cancelAdminPassword();
		// Remove the dead session from UI immediately to prevent retry loop
		this.storedSessions.update((sessions) =>
			sessions.filter((s) => s.sessionId !== session.sessionId),
		);

		// Show specific error based on status
		const isSessionGone = err.status === 404 || err.status === 401;
		this.errorMessage.set(
			isSessionGone
				? 'La sesión expiró o fue eliminada. Inicia sesión nuevamente.'
				: 'Error al cambiar de sesión. Intenta de nuevo.',
		);
		this.showError.set(true);

		logger.warn('[QuickLogin] Session switch failed', err.status, session.sessionId);

		// If no sessions left, show login form
		if (this.storedSessions().length === 0) {
			this.showLoginForm.set(true);
		} else {
			// Reload sessions from server to sync with current state
			this.reloadSessions();
		}
	}

	private reloadSessions(): void {
		this.authService
			.getSessions()
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (sessions) => {
					this.storedSessions.set(sessions);
					if (sessions.length === 0) {
						this.showLoginForm.set(true);
					}
				},
			});
	}

	get remainingAttempts(): number {
		return this.authService.remainingAttempts;
	}

	get isBlocked(): boolean {
		return this.authService.isBlocked;
	}

	/** Segundos restantes del bloqueo por cuenta impuesto por el BE (0 = sin bloqueo). */
	accountLockSeconds = signal(0);
	private lockTimer: ReturnType<typeof setInterval> | null = null;

	get isDisabled(): boolean {
		return this.isBlocked || this.isLoading() || this.accountLockSeconds() > 0;
	}

	private syncAccountLock(): void {
		const seconds = this.authService.accountLockRemainingSeconds ?? 0;
		this.accountLockSeconds.set(seconds);
		if (seconds <= 0) {
			this.stopLockTimer();
			return;
		}
		if (this.lockTimer === null) {
			this.lockTimer = setInterval(() => {
				const left = this.authService.accountLockRemainingSeconds ?? 0;
				this.accountLockSeconds.set(left);
				if (left <= 0) {
					this.stopLockTimer();
					this.showError.set(false);
					this.errorMessage.set('');
				} else {
					this.errorMessage.set(
						UI_AUTH_MESSAGES.accountLocked(Math.max(1, Math.ceil(left / 60))),
					);
				}
			}, 1000);
		}
	}

	private stopLockTimer(): void {
		if (this.lockTimer !== null) {
			clearInterval(this.lockTimer);
			this.lockTimer = null;
		}
	}
	// #endregion

	// #region Event handlers
	onLogin(): void {
		this.showError.set(false);
		this.errorMessage.set('');

		// ! Marcar todos los campos como touched para mostrar errores.
		this.loginForm.markAllAsTouched();

		if (this.loginForm.invalid) {
			this.errorMessage.set(UI_LOGIN_MESSAGES.formInvalid);
			this.showError.set(true);
			return;
		}

		if (this.accountLockSeconds() > 0) {
			return;
		}

		if (this.isBlocked) {
			this.goBack();
			return;
		}

		this.isLoading.set(true);
		const { dni, password, rol, rememberMe } = this.loginForm.getRawValue();

		this.authService
			.login(dni, password, rol, rememberMe)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: (response) => {
					this.isLoading.set(false);

					if (response.success) {
						// ! Clear SW cache + permisos to avoid leaking previous session state.
						this.swService.clearCache();
						this.userPermissionsService.clear();
						this.router.navigate(['/intranet']);
					} else {
						if ((this.authService.accountLockRemainingSeconds ?? 0) > 0) {
							// * Bloqueo por cuenta (BE): mostrar mensaje con minutos y deshabilitar el envío.
							this.errorMessage.set(response.mensaje);
							this.showError.set(true);
							this.syncAccountLock();
						} else if (this.authService.isBlocked) {
							// * Soft lock: show message then return to public home.
							this.errorMessage.set(
								UI_LOGIN_MESSAGES.tooManyAttemptsRedirect,
							);
							this.showError.set(true);
							setTimeout(() => this.goBack(), 2000);
						} else {
							this.errorMessage.set(
								response.mensaje ||
									UI_LOGIN_MESSAGES.invalidCredentials(this.remainingAttempts),
							);
							this.showError.set(true);
						}
					}
				},
				error: () => {
					this.isLoading.set(false);
					this.errorMessage.set(UI_LOGIN_MESSAGES.connectionError);
					this.showError.set(true);
				},
			});
	}

	onForgotPassword(event: Event): void {
		event.preventDefault();
		// TODO: Implementar recuperación de contraseña.
		// Flujo esperado: el usuario ingresa su DNI → backend envía un enlace/código al correo
		// registrado → el usuario establece nueva contraseña. Requiere endpoint POST /api/auth/forgot-password
		// y pantalla de reset. Mientras tanto, el Director puede resetear contraseñas manualmente desde Usuarios admin.
	}

	showForm(): void {
		this.showLoginForm.set(true);
	}

	backToSessions(): void {
		this.showLoginForm.set(false);
		this.showError.set(false);
		this.errorMessage.set('');
	}

	removeSession(event: Event, session: StoredSession): void {
		event.stopPropagation();
		this.authService
			.removeSession(session.sessionId)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: () => {
					this.storedSessions.update((sessions) =>
						sessions.filter((s) => s.sessionId !== session.sessionId),
					);
					// If no sessions left, show the login form
					if (this.storedSessions().length === 0) {
						this.showLoginForm.set(true);
					}
				},
				error: () => {
					this.errorMessage.set('Error al eliminar la sesión');
					this.showError.set(true);
				},
			});
	}

	togglePasswordVisibility(): void {
		this.showPassword.update((v) => !v);
	}
	// #endregion

	// #region Helpers privados
	private goBack(): void {
		this.router.navigate(['/']);
	}
	// #endregion
}
