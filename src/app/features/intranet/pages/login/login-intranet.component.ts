import { AppValidators, LoginFormGroup } from '@intranet-shared/validators';
import {
	AuthService,
	StoredSession,
	SwService,
	UserPermissionsService,
	UserRole,
} from '@core/services';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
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
import { AdminSwitchService } from './admin-switch.service';
import { LockCountdown, lockMinutes } from './lock-countdown';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { UI_AUTH_MESSAGES, UI_LOGIN_MESSAGES } from '@app/shared/constants';
import { EduAvatar, EduButton, EduDialog, EduInputText, EduSelect, EduToggle, EduTooltip } from '@edu-ui';

@Component({
	selector: 'app-login-intranet',
	providers: [AdminSwitchService],
	changeDetection: ChangeDetectionStrategy.OnPush,
	imports: [
		ReactiveFormsModule,
		EduAvatar, EduButton, EduDialog, EduInputText,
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
	private adminSwitch = inject(AdminSwitchService);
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

	pendingAdminSession = this.adminSwitch.pendingAdminSession;
	switchPassword = this.adminSwitch.switchPassword;
	/** Segundos restantes del bloqueo 429 de la sesión rápida (0 = sin bloqueo). */
	switchLockSeconds = this.adminSwitch.lock.seconds;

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
	constructor() {
		this.adminSwitch.attach({
			isLoading: this.isLoading,
			errorMessage: this.errorMessage,
			showError: this.showError,
			onSessionGone: (session) => this.onSessionGone(session),
		});
	}

	ngOnInit(): void {
		// ! If already authenticated, skip login UI entirely.
		if (this.authService.isAuthenticated) {
			this.router.navigate(['/intranet']);
			return;
		}
		this.destroyRef.onDestroy(() => this.accountLock.stop());
		this.authService.resetAttempts();
		this.syncAccountLock();
		this.loginForm.valueChanges
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe(() => this.reconcileAccountLock());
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

	quickLogin(session: StoredSession): void {
		this.adminSwitch.quickLogin(session);
	}

	submitAdminPassword(): void {
		this.adminSwitch.submitAdminPassword();
	}

	cancelAdminPassword(): void {
		this.adminSwitch.cancelAdminPassword();
	}

	/** Sesión guardada inválida: se quita de la UI para evitar bucles de reintento. */
	private onSessionGone(session: StoredSession): void {
		this.storedSessions.update((sessions) =>
			sessions.filter((s) => s.sessionId !== session.sessionId),
		);
		if (this.storedSessions().length === 0) {
			this.showLoginForm.set(true);
		} else {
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

	/** Bloqueo por cuenta impuesto por el BE (login normal). */
	private accountLock = new LockCountdown();
	/** Segundos restantes del bloqueo (0 = sin bloqueo). */
	accountLockSeconds = this.accountLock.seconds;

	/** Envío: también se deshabilita mientras la cuenta escrita está bloqueada. */
	get isDisabled(): boolean {
		return this.isBlocked || this.isLoading() || this.accountLockSeconds() > 0;
	}

	/** Campos: el bloqueo es de una cuenta, así que no impide cambiar de DNI, de contraseña ni de rol. */
	get areFieldsDisabled(): boolean {
		return this.isBlocked || this.isLoading();
	}

	/** Segundos de bloqueo de la cuenta que hay escrita en el formulario (rol + DNI); 0 si no está bloqueada. */
	private currentAccountLockSeconds(): number {
		const { dni, rol } = this.loginForm.getRawValue();
		return this.authService.accountLockRemainingSeconds(dni, rol);
	}

	/** Al cambiar de cuenta en el formulario, el bloqueo de otra cuenta deja de mostrarse y de impedir el envío. */
	private reconcileAccountLock(): void {
		const left = this.currentAccountLockSeconds();
		if (left > 0) {
			this.errorMessage.set(UI_AUTH_MESSAGES.accountLocked(lockMinutes(left)));
			this.showError.set(true);
			this.syncAccountLock();
			return;
		}
		if (this.accountLockSeconds() > 0) {
			this.accountLock.stop();
			this.accountLock.seconds.set(0);
			this.showError.set(false);
			this.errorMessage.set('');
		}
	}

	/** Refresca el mensaje cuando cambian los minutos; al llegar a cero rehabilita el envío. */
	private syncAccountLock(): void {
		this.accountLock.start(
			() => this.currentAccountLockSeconds(),
			(left) => {
				// El mensaje de bloqueo es del formulario: no se escribe sobre la vista de sesiones guardadas.
				if (!this.showLoginForm()) return;
				if (left <= 0) {
					this.showError.set(false);
					this.errorMessage.set('');
				} else {
					this.errorMessage.set(UI_AUTH_MESSAGES.accountLocked(lockMinutes(left)));
				}
			},
		);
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
						if (this.currentAccountLockSeconds() > 0) {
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
