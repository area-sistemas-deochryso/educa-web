// #region Imports
import { AuthUser, CambiarContrasenaRequest, LoginResponse, StoredSession, UserRole } from './auth.models';
import { HttpErrorResponse } from '@angular/common/http';
import { EMPTY, Observable, catchError, firstValueFrom, map, of, tap, timeout } from 'rxjs';
import { Injectable, inject, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';

/** Must match CHANNEL_NAME in session-activity.service.ts */
const SESSION_CHANNEL_NAME = 'educa-session';

import { ActivityTrackerService } from '../error/activity-tracker.service';
import { ErrorReporterService } from '../error/error-reporter.service';
import { AuthApiService } from './auth-api.service';
import { StorageService } from '../storage';
import { logger, Duration, parseProblemDetails } from '@core/helpers';
import { resetErrorInterceptorState } from '@core/interceptors/error/error.interceptor';
import { resetRateLimitState } from '@core/interceptors/rate-limit/rate-limit.interceptor';
import { UI_AUTH_MESSAGES } from '@app/shared/constants';
import { AuthStore } from '@core/store';
import { WalDbService } from '../wal/wal-db.service';

// #endregion
// #region Implementation

/**
 * Authentication facade that orchestrates API, storage, and reactive state.
 * Token is managed server-side via HttpOnly cookie — never visible to JS.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
	/** Igual al bloqueo por cuenta del BE (ILoginLockoutService.MaxFailedAttempts = 5). */
	private readonly MAX_LOGIN_ATTEMPTS = 5;
	private api = inject(AuthApiService);
	private storage = inject(StorageService);
	private activityTracker = inject(ActivityTrackerService);
	private errorReporter = inject(ErrorReporterService);
	private authStore = inject(AuthStore);
	private walDb = inject(WalDbService);

	// #region Reactive state
	private readonly _isAuthenticated = signal(this.storage.hasUserInfo());
	private readonly _currentUser = signal<AuthUser | null>(this.storage.getUser());
	/**
	 * Contador de intentos en memoria — es solo UX (mensaje temprano + gate visual), no protección real:
	 * se resetea con F5 y no persiste entre pestañas. La protección real es del backend
	 * (`[EnableRateLimiting("login")]` en `AuthController`, 60 intentos/min por IP).
	 */
	private readonly _loginAttempts = signal(0);
	/**
	 * Epoch ms hasta el cual el BE bloqueó el login de cada cuenta (429 ACCOUNT_LOCKED), por `rol:dni`.
	 * El BE bloquea por cuenta, así que el cliente también: el bloqueo de un DNI no debe impedir ni
	 * mostrarse en el login de otro.
	 */
	private readonly _accountLocks = signal<Readonly<Record<string, number>>>({});
	/**
	 * Dimensiones de salud de sede en estado Crítico para la sede del usuario
	 * actual (solo poblado por el BE para roles del tier Administrativo — ver
	 * `LoginResponse.dimensionesSaludCritica`). Se actualiza en cada
	 * login/refresh; `SaludSedeAlertService` reacciona a sus cambios.
	 */
	private readonly _dimensionesSaludCritica = signal<string[]>([]);

	/** Sede demo (sandbox, ADR-0015): lo actualiza cada login/refresh. */
	private readonly _esDemo = signal(false);

	// Signal reads (synchronous)
	get isAuthenticated(): boolean { return this._isAuthenticated(); }
	get currentUser(): AuthUser | null { return this._currentUser(); }
	get loginAttempts(): number { return this._loginAttempts(); }
	get remainingAttempts(): number { return this.MAX_LOGIN_ATTEMPTS - this._loginAttempts(); }
	get isBlocked(): boolean { return this._loginAttempts() >= this.MAX_LOGIN_ATTEMPTS; }

	/** Segundos restantes del bloqueo de esa cuenta (rol + DNI) impuesto por el BE; 0 si no está bloqueada. */
	accountLockRemainingSeconds(dni: string, rol: UserRole): number {
		const until = this._accountLocks()[this.accountLockKey(dni, rol)] ?? 0;
		return Math.max(0, Math.ceil((until - Date.now()) / 1000));
	}

	private accountLockKey(dni: string, rol: UserRole): string {
		return `${rol}:${(dni ?? '').trim()}`;
	}

	readonly dimensionesSaludCritica = this._dimensionesSaludCritica.asReadonly();
	readonly esDemo = this._esDemo.asReadonly();

	// Observable bridges for consumers that use toSignal(authService.isAuthenticated$)
	isAuthenticated$ = toObservable(this._isAuthenticated);
	currentUser$ = toObservable(this._currentUser);
	loginAttempts$ = toObservable(this._loginAttempts);
	// #endregion

	// #region Commands

	/**
	 * Log in. The server sets the HttpOnly cookie — we never see the token.
	 */
	login(
		dni: string,
		password: string,
		rol: UserRole,
		rememberMe = false,
	): Observable<LoginResponse> {
		if (this.isBlocked) {
			return of({
				success: false,
				token: '',
				rol: rol,
				nombreCompleto: '',
				entityId: 0,
				sedeId: 0,
				mensaje: UI_AUTH_MESSAGES.loginTooManyAttempts,
			});
		}

		// ! 429 ACCOUNT_LOCKED no se reintenta: mientras dure el bloqueo de ESA cuenta no se llama al BE.
		const lockedFor = this.accountLockRemainingSeconds(dni, rol);
		if (lockedFor > 0) {
			return of(this.lockedResponse(rol, lockedFor));
		}

		return this.api.login({ dni, contraseña: password, rol, rememberMe }).pipe(
			tap((response) => {
				if (response.success) {
					this.handleSuccessfulLogin(response, rememberMe);
				} else {
					this.incrementAttempts();
				}
			}),
			catchError((error) => {
				const lockSeconds = this.extractAccountLockSeconds(error);
				if (lockSeconds !== null) {
					this._accountLocks.update((locks) => ({
						...locks,
						[this.accountLockKey(dni, rol)]: Date.now() + lockSeconds * 1000,
					}));
					return of(this.lockedResponse(rol, lockSeconds));
				}
				this.incrementAttempts();
				return of({
					success: false,
					token: '',
					rol: rol,
					nombreCompleto: '',
					entityId: 0,
					sedeId: 0,
					mensaje:
						(error instanceof HttpErrorResponse ? parseProblemDetails(error).detail : null) ||
						UI_AUTH_MESSAGES.loginError,
				});
			}),
		);
	}

	private lockedResponse(rol: UserRole, seconds: number): LoginResponse {
		return {
			success: false,
			token: '',
			rol,
			nombreCompleto: '',
			entityId: 0,
			sedeId: 0,
			mensaje: UI_AUTH_MESSAGES.accountLocked(Math.max(1, Math.ceil(seconds / 60))),
		};
	}

	/** Segundos de bloqueo si el error es 429 con errorCode ACCOUNT_LOCKED; null si no aplica. */
	private extractAccountLockSeconds(error: unknown): number | null {
		if (!(error instanceof HttpErrorResponse) || error.status !== 429) return null;
		if (error.error?.errorCode !== 'ACCOUNT_LOCKED') return null;
		const retryAfter = Number(error.headers?.get('Retry-After'));
		return Number.isFinite(retryAfter) && retryAfter > 0 ? Math.ceil(retryAfter) : 15 * 60;
	}

	/**
	 * Fetch the authenticated user profile and update local storage.
	 * The HttpOnly cookie is sent automatically by the browser.
	 */
	getProfile() {
		return this.api.getProfile().pipe(
			tap((profile) => {
				const currentUser = this.currentUser;
				if (currentUser && profile) {
					const updatedUser: AuthUser = {
						...currentUser,
						dni: profile.dni,
						nombreCompleto: profile.nombreCompleto,
					};
					this.setCurrentUser(updatedUser);
					this.storage.setUser(updatedUser);
				}
			}),
		);
	}

	/**
	 * Verify the current session by requesting the profile.
	 * The HttpOnly cookie is sent automatically.
	 */
	verifyToken(): Observable<boolean> {
		return this.getProfile().pipe(map((profile) => !!profile));
	}

	/**
	 * Log out: tell the server to clear the cookie, then clean up local state.
	 * The API call has a 5s timeout — if it fails, cookies may persist but
	 * local state is always cleaned immediately.
	 */
	logout(): void {
		this.activityTracker.track('STATE_CHANGE', 'Logout');
		this.api.logout().pipe(
			timeout(Duration.seconds(5).ms),
			catchError((err) => {
				logger.warn('[Auth] Logout API failed — HttpOnly cookies may persist until expiry', err);
				return EMPTY;
			}),
		).subscribe();

		// Clean local state immediately (don't wait for API)
		this.storage.clearPermisos();
		this.storage.clearAuth();

		// Offline queue belongs to the user who is leaving: drop it so a later login on
		// the same device never finds (or replays) their pending payloads. Token refresh
		// does not go through logout(), so same-user pending ops survive a refresh.
		this.clearOfflineQueue();

		resetErrorInterceptorState();
		resetRateLimitState();
		this.errorReporter.resetOnLogout();

		this._isAuthenticated.set(false);
		this.setCurrentUser(null);
		this._dimensionesSaludCritica.set([]);
		this._esDemo.set(false);
		this.resetAttempts();
	}

	private clearOfflineQueue(): void {
		try {
			this.walDb.clear().catch((err) => logger.warn('[Auth] Could not clear the WAL queue on logout', err));
		} catch (err) {
			logger.warn('[Auth] Could not clear the WAL queue on logout', err);
		}
	}

	resetAttempts(): void {
		this._loginAttempts.set(0);
	}

	/**
	 * Actualiza la alerta de salud de sede crítica. Llamado tras login (con el
	 * `LoginResponse`) y tras cada refresh exitoso de `SessionRefreshService`
	 * (que llama a `AuthApiService.refresh()` directamente, sin pasar por
	 * `AuthService.login()`).
	 */
	setDimensionesSaludCritica(dimensiones: string[] | undefined): void {
		this._dimensionesSaludCritica.set(dimensiones ?? []);
	}

	/** Marca la sesión como sede demo. Mismo ciclo de vida que `setDimensionesSaludCritica`. */
	setEsDemo(esDemo: boolean | undefined): void {
		this._esDemo.set(esDemo === true);
	}

	/**
	 * Change the authenticated user's own password.
	 */
	cambiarContrasena(dto: CambiarContrasenaRequest): Observable<{ mensaje: string }> {
		return this.api.cambiarContrasena(dto);
	}

	// #endregion

	// #region Sessions (Multi-User)

	/**
	 * Get stored sessions for the current device (for user switcher UI).
	 */
	getSessions(): Observable<StoredSession[]> {
		return this.api.getSessions();
	}

	/**
	 * Switch to a different stored session.
	 * The server sets the new auth cookie.
	 */
	switchSession(sessionId: string, password?: string): Observable<StoredSession> {
		return this.api.switchSession(sessionId, password).pipe(
			tap((session) => {
				const user: AuthUser = {
					rol: session.rol as UserRole,
					nombreCompleto: session.nombreCompleto,
					entityId: session.entityId,
					sedeId: session.sedeId,
				};
				this.setCurrentUser(user);
				this.storage.setUser(user);
				this._isAuthenticated.set(true);
				this.setDimensionesSaludCritica(session.dimensionesSaludCritica);
				this.setEsDemo(session.esDemo);
				this.broadcastLoginEvent(user);
			}),
		);
	}

	/**
	 * Remove a stored session from the server.
	 */
	removeSession(sessionId: string): Observable<void> {
		return this.api.deleteSession(sessionId);
	}

	// #endregion

	// #region Private helpers

	/**
	 * Single write path for the session user. `AuthStore` keeps a parallel copy that some
	 * components read (`attendance-estudiante`, `estudiante-grupos-tab`, `horarios.store`);
	 * it only loads from storage at boot, so without this sync it kept the previous user after
	 * a login or session switch without reload (stale name/entityId).
	 */
	private setCurrentUser(user: AuthUser | null): void {
		this._currentUser.set(user);
		if (user) {
			this.authStore.setUser(user);
		} else {
			this.authStore.reset();
		}
	}

	/**
	 * Persist user info (without token) and update reactive state.
	 */
	private handleSuccessfulLogin(response: LoginResponse, rememberMe = false): void {
		const user: AuthUser = {
			rol: response.rol,
			nombreCompleto: response.nombreCompleto,
			entityId: response.entityId,
			sedeId: response.sedeId,
		};

		// Only store user info — token is in HttpOnly cookie
		try {
			this.storage.setUser(user, rememberMe);
		} catch (e) {
			logger.error('[Auth] Failed to persist user session:', e);
		}

		this._isAuthenticated.set(true);
		this.setCurrentUser(user);
		this.setDimensionesSaludCritica(response.dimensionesSaludCritica);
		this.setEsDemo(response.esDemo);
		this.resetAttempts();
		this.activityTracker.track('STATE_CHANGE', `Login exitoso: ${user.rol}`);

		// Notify other tabs: the cookie changed. Tabs with a different active user
		// will force logout so their stale menu/permisos don't cause 403 errors.
		this.broadcastLoginEvent(user);

		// Fire-and-forget: despierta el pool de conexiones de Azure SQL para que
		// las primeras paginas de datos no sufran el cold start de ~12s.
		firstValueFrom(this.api.warmup()).catch(() => {
			// Best-effort: si el warmup falla, la primera request paga el cold start.
		});
	}

	/**
	 * Broadcast a login event to other tabs/windows sharing the same origin.
	 * Uses a short-lived BroadcastChannel so AuthService has no persistent channel.
	 */
	private broadcastLoginEvent(user: AuthUser): void {
		try {
			const channel = new BroadcastChannel(SESSION_CHANNEL_NAME);
			channel.postMessage({ type: 'login', entityId: user.entityId, rol: user.rol });
			channel.close();
		} catch {
			// BroadcastChannel not available (old Safari, SSR) — safe to ignore
		}
	}

	private incrementAttempts(): void {
		this._loginAttempts.set(this.loginAttempts + 1);
	}

	// #endregion
}
// #endregion
