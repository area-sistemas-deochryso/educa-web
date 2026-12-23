import { AppValidators, LoginFormGroup } from '@intranet-shared/validators';
import {
	AuthService,
	StorageService,
	StoredSession,
	SwService,
	UserPermissionsService,
	UserRole,
} from '@core/services';
import {
	ChangeDetectionStrategy,
	Component,
	DestroyRef,
	ElementRef,
	Injector,
	OnInit,
	inject,
	signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
	LoginButtonComponent,
	LoginErrorMessageComponent,
	LoginHeaderComponent,
	LoginInputComponent,
	LoginOptionsComponent,
	RolOption,
} from '@intranet-shared/components/login';
import { FormErrorComponent } from '@intranet-shared/components/form-error';

import { Router } from '@angular/router';

import { DigitsOnlyInputDirective, UppercaseInputDirective } from '@intranet-shared/directives';
import { InitialsPipe } from '@intranet-shared/pipes';
import { TrackClickDirective, TrackSubmitDirective } from '@shared/directives';
import { AdminSwitchService } from './admin-switch.service';
import { LoginAccountLock } from './login-account-lock';
import { LoginRoleStep } from './login-role-step';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { UI_LOGIN_MESSAGES } from '@app/shared/constants';
import { LOGIN_PRIMARY_ROLES, LOGIN_ROLES, LOGIN_ROLE_ICONS } from './login-roles';
import { EduAvatar, EduButton, EduDialog, EduInputText, EduToggle, EduTooltip } from '@edu-ui';

@Component({
	selector: 'app-login-intranet',
	providers: [AdminSwitchService],
	changeDetection: ChangeDetectionStrategy.OnPush,
	imports: [
		ReactiveFormsModule,
		EduAvatar, EduButton, EduDialog, EduInputText,
		EduToggle,
		EduTooltip,
		FormErrorComponent,
		LoginHeaderComponent,
		LoginErrorMessageComponent,
		LoginInputComponent,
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
	private roleStep = new LoginRoleStep({
		storage: inject(StorageService),
		injector: inject(Injector),
		host: inject<ElementRef<HTMLElement>>(ElementRef),
		setRole: (role) => this.loginForm.controls.rol.setValue(role),
	});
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
	// * Wizard: 1) elegir rol, 2) credenciales.
	step = this.roleStep.step;
	// * true cuando el rol vino de la memoria del último login (se muestra 'Cambiar rol').
	rememberedRole = this.roleStep.remembered;

	// * Stored sessions for quick-login (server-side, no passwords exposed).
	storedSessions = signal<StoredSession[]>([]);

	pendingAdminSession = this.adminSwitch.pendingAdminSession;
	switchPassword = this.adminSwitch.switchPassword;
	/** Segundos restantes del bloqueo 429 de la sesión rápida (0 = sin bloqueo). */
	switchLockSeconds = this.adminSwitch.lock.seconds;

	roles: RolOption[] = LOGIN_ROLES;
	readonly roleIcons = LOGIN_ROLE_ICONS;

	// * Roles de uso diario primero; el personal administrativo agrupado aparte.
	readonly primaryRoles = LOGIN_ROLES.slice(0, LOGIN_PRIMARY_ROLES);
	readonly staffRoles = LOGIN_ROLES.slice(LOGIN_PRIMARY_ROLES);

	get selectedRole(): UserRole { return this.loginForm.controls.rol.value; }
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
		this.accountLock.sync();
		this.loginForm.valueChanges
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe(() => this.accountLock.reconcile());
		this.roleStep.restore(this.roles);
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
	private accountLock = new LoginAccountLock({
		remainingSeconds: (dni, rol) => this.authService.accountLockRemainingSeconds(dni, rol),
		currentAccount: () => this.loginForm.getRawValue(),
		errorMessage: this.errorMessage,
		showError: this.showError,
		showLoginForm: this.showLoginForm,
	});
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
						if (this.accountLock.current() > 0) {
							// * Bloqueo por cuenta (BE): mostrar mensaje con minutos y deshabilitar el envío.
							this.errorMessage.set(response.mensaje);
							this.showError.set(true);
							this.accountLock.sync();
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

	showForm(): void {
		this.showLoginForm.set(true);
		this.roleStep.focus();
	}

	selectRole(role: UserRole): void {
		this.roleStep.select(role);
	}

	changeRole(): void {
		this.showError.set(false);
		this.errorMessage.set('');
		this.roleStep.goTo('role');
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
