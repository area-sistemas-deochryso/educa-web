import { AppValidators, LoginFormGroup } from '@intranet-shared/validators';
import {
	AuthService,
	StorageService,
	StoredSession,
	SwService,
	UserPermissionsService,
	UserRole,
} from '@core/services';
import { HttpErrorResponse } from '@angular/common/http';
import {
	ChangeDetectionStrategy,
	Component,
	DestroyRef,
	ElementRef,
	Injector,
	OnInit,
	afterNextRender,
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
import { logger } from '@core/helpers';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { UI_LOGIN_MESSAGES } from '@app/shared/constants';
import { LOGIN_PRIMARY_ROLES, LOGIN_ROLES, LOGIN_ROLE_ICONS } from './login-roles';
import { EduAvatar, EduInputText, EduToggle, EduTooltip } from '@edu-ui';

export type LoginStep = 'role' | 'credentials';

@Component({
	selector: 'app-login-intranet',
	changeDetection: ChangeDetectionStrategy.OnPush,
	imports: [
		ReactiveFormsModule,
		EduAvatar,
		EduInputText,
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
	private storage = inject(StorageService);
	private injector = inject(Injector);
	private host = inject<ElementRef<HTMLElement>>(ElementRef);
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
	step = signal<LoginStep>('role');
	// * true cuando el rol vino de la memoria del último login (se muestra 'Cambiar rol').
	rememberedRole = signal(false);

	// * Stored sessions for quick-login (server-side, no passwords exposed).
	storedSessions = signal<StoredSession[]>([]);

	roles: RolOption[] = LOGIN_ROLES;
	readonly roleIcons = LOGIN_ROLE_ICONS;

	// * Roles de uso diario primero; el personal administrativo agrupado aparte.
	readonly primaryRoles = LOGIN_ROLES.slice(0, LOGIN_PRIMARY_ROLES);
	readonly staffRoles = LOGIN_ROLES.slice(LOGIN_PRIMARY_ROLES);

	get selectedRole(): UserRole { return this.loginForm.controls.rol.value; }
	// #endregion

	// #region Lifecycle
	ngOnInit(): void {
		// ! If already authenticated, skip login UI entirely.
		if (this.authService.isAuthenticated) {
			this.router.navigate(['/intranet']);
			return;
		}
		this.authService.resetAttempts();
		this.restoreLastRole();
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
		this.isLoading.set(true);
		this.showError.set(false);

		this.authService
			.switchSession(session.sessionId)
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe({
				next: () => {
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

	get isDisabled(): boolean {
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
						if (this.authService.isBlocked) {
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
		this.focusStep();
	}

	selectRole(role: UserRole): void {
		this.loginForm.controls.rol.setValue(role);
		this.storage.setLoginLastRole(role);
		this.rememberedRole.set(false);
		this.goToStep('credentials');
	}

	changeRole(): void {
		this.showError.set(false);
		this.errorMessage.set('');
		this.goToStep('role');
	}

	private goToStep(step: LoginStep): void { this.step.set(step); this.focusStep(); }

	private focusStep(): void {
		afterNextRender(
			() => {
				const root = this.host.nativeElement;
				const target =
					this.step() === 'role'
						? (root.querySelector<HTMLElement>('.role-card.on') ??
							root.querySelector<HTMLElement>('.role-card'))
						: root.querySelector<HTMLElement>('#login-dni');
				target?.focus();
			},
			{ injector: this.injector },
		);
	}

	private restoreLastRole(): void {
		const match = this.roles.find((r) => r.value === this.storage.getLoginLastRole());
		if (!match) return;
		this.loginForm.controls.rol.setValue(match.value);
		this.rememberedRole.set(true);
		this.step.set('credentials');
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
