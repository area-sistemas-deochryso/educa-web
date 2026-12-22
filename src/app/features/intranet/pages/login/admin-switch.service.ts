import { HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, Injectable, WritableSignal, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, Validators } from '@angular/forms';
import { AuthService, StoredSession, SwService, UserPermissionsService } from '@core/services';
import { logger } from '@core/helpers';
import { UI_AUTH_MESSAGES } from '@app/shared/constants';
import { LockCountdown, lockMinutes } from './lock-countdown';

/** Estado de la pantalla de login que el flujo de sesión rápida necesita escribir. */
export interface AdminSwitchHost {
	isLoading: WritableSignal<boolean>;
	errorMessage: WritableSignal<string>;
	showError: WritableSignal<boolean>;
	/** La sesión guardada ya no es válida en el servidor (404/401 genérico u otro fallo). */
	onSessionGone(session: StoredSession): void;
}

/**
 * Sesión rápida: cambio de sesión guardada y diálogo de contraseña de Administrador
 * (switch-session exige { password } solo para ese rol) con su manejo de errores.
 * Se provee a nivel de componente.
 */
@Injectable()
export class AdminSwitchService {
	private authService = inject(AuthService);
	private userPermissionsService = inject(UserPermissionsService);
	private swService = inject(SwService);
	private destroyRef = inject(DestroyRef);
	private host!: AdminSwitchHost;

	/** Tarjeta de Administrador a la espera de contraseña (null = sin diálogo). */
	readonly pendingAdminSession = signal<StoredSession | null>(null);
	/** Contraseña solo en memoria del control; se limpia al enviar o cancelar. Nunca se persiste ni se registra. */
	readonly switchPassword = new FormControl('', {
		nonNullable: true,
		validators: [Validators.required],
	});
	/** Bloqueo 429 ACCOUNT_LOCKED de la sesión rápida: segundos restantes (0 = sin bloqueo). */
	readonly lock = new LockCountdown();
	private lockDeadline = 0;

	constructor() {
		this.destroyRef.onDestroy(() => this.lock.stop());
	}

	attach(host: AdminSwitchHost): void {
		this.host = host;
	}

	quickLogin(session: StoredSession): void {
		// * Solo Administrador exige contraseña; el resto entra con un clic.
		if (session.rol === 'Administrador') {
			this.switchPassword.reset('');
			this.clearError();
			this.pendingAdminSession.set(session);
			return;
		}
		this.performSwitch(session);
	}

	submitAdminPassword(): void {
		const session = this.pendingAdminSession();
		if (!session || this.host.isLoading() || this.lock.seconds() > 0) return;
		if (this.switchPassword.invalid) {
			this.switchPassword.markAsTouched();
			return;
		}
		this.performSwitch(session, this.switchPassword.value);
	}

	cancelAdminPassword(): void {
		this.switchPassword.reset('');
		this.pendingAdminSession.set(null);
		this.lock.stop();
		this.lock.seconds.set(0);
		this.clearError();
	}

	private clearError(): void {
		this.host.showError.set(false);
		this.host.errorMessage.set('');
	}

	private showMessage(message: string): void {
		this.host.errorMessage.set(message);
		this.host.showError.set(true);
	}

	private performSwitch(session: StoredSession, password?: string): void {
		this.host.isLoading.set(true);
		this.host.showError.set(false);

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
					this.host.isLoading.set(false);
					this.handleError(err, session);
				},
			});
	}

	private handleError(err: HttpErrorResponse, session: StoredSession): void {
		const errorCode = err.error?.errorCode;

		// * Errores de credencial/bloqueo: la tarjeta sigue vigente, no se elimina.
		if (err.status === 429 && errorCode === 'ACCOUNT_LOCKED') {
			const retryAfter = Number(err.headers?.get('Retry-After'));
			const seconds = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : 15 * 60;
			this.switchPassword.reset('');
			this.startLock(seconds);
			return;
		}
		if (err.status === 401 && errorCode === 'SWITCH_PASSWORD_REQUIRED') {
			this.switchPassword.reset('');
			this.pendingAdminSession.set(session);
			this.showMessage(UI_AUTH_MESSAGES.switchPasswordRequired);
			return;
		}
		if (err.status === 401 && errorCode === 'INVALID_CREDENTIALS') {
			this.switchPassword.reset('');
			this.showMessage(UI_AUTH_MESSAGES.switchInvalidPassword);
			return;
		}

		this.cancelAdminPassword();
		const isSessionGone = err.status === 404 || err.status === 401;
		this.showMessage(
			isSessionGone
				? 'La sesión expiró o fue eliminada. Inicia sesión nuevamente.'
				: 'Error al cambiar de sesión. Intenta de nuevo.',
		);
		logger.warn('[QuickLogin] Session switch failed', err.status, session.sessionId);
		this.host.onSessionGone(session);
	}

	/** Muestra los minutos restantes, los refresca cada minuto y rehabilita el envío al llegar a cero. */
	private startLock(seconds: number): void {
		this.lockDeadline = Date.now() + seconds * 1000;
		this.lock.stop();
		this.showMessage(UI_AUTH_MESSAGES.accountLocked(lockMinutes(seconds)));
		this.lock.start(
			() => Math.max(0, Math.ceil((this.lockDeadline - Date.now()) / 1000)),
			(left) => {
				if (left <= 0) this.clearError();
				else this.host.errorMessage.set(UI_AUTH_MESSAGES.accountLocked(lockMinutes(left)));
			},
		);
	}
}
