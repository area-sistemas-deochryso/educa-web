import type { Signal, WritableSignal } from '@angular/core';
import { UI_AUTH_MESSAGES } from '@app/shared/constants';
import type { UserRole } from '@core/services';

import { LockCountdown, lockMinutes } from './lock-countdown';

export interface LoginAccountLockDeps {
	/** Segundos de bloqueo de una cuenta (rol + DNI), según el AuthService. */
	remainingSeconds: (dni: string, rol: UserRole) => number;
	/** Cuenta escrita hoy en el formulario. */
	currentAccount: () => { dni: string; rol: UserRole };
	errorMessage: WritableSignal<string>;
	showError: WritableSignal<boolean>;
	showLoginForm: Signal<boolean>;
}

/**
 * Bloqueo por cuenta (BE) del login normal: el bloqueo es de UNA cuenta, así que solo aplica
 * mientras esa cuenta está escrita en el formulario.
 */
export class LoginAccountLock {
	private readonly countdown = new LockCountdown();
	/** Segundos restantes del bloqueo de la cuenta escrita (0 = sin bloqueo). */
	readonly seconds = this.countdown.seconds;

	constructor(private readonly deps: LoginAccountLockDeps) {}

	/** Segundos de bloqueo de la cuenta que hay escrita en el formulario; 0 si no está bloqueada. */
	current(): number {
		const { dni, rol } = this.deps.currentAccount();
		return this.deps.remainingSeconds(dni, rol);
	}

	/** Al cambiar de cuenta, el bloqueo de otra cuenta deja de mostrarse y de impedir el envío. */
	reconcile(): void {
		const left = this.current();
		if (left > 0) {
			this.deps.errorMessage.set(UI_AUTH_MESSAGES.accountLocked(lockMinutes(left)));
			this.deps.showError.set(true);
			this.sync();
			return;
		}
		if (this.seconds() > 0) {
			this.countdown.stop();
			this.seconds.set(0);
			this.deps.showError.set(false);
			this.deps.errorMessage.set('');
		}
	}

	/** Refresca el mensaje cuando cambian los minutos; al llegar a cero rehabilita el envío. */
	sync(): void {
		this.countdown.start(
			() => this.current(),
			(left) => {
				// El mensaje de bloqueo es del formulario: no se escribe sobre la vista de sesiones guardadas.
				if (!this.deps.showLoginForm()) return;
				if (left <= 0) {
					this.deps.showError.set(false);
					this.deps.errorMessage.set('');
				} else {
					this.deps.errorMessage.set(UI_AUTH_MESSAGES.accountLocked(lockMinutes(left)));
				}
			},
		);
	}

	stop(): void {
		this.countdown.stop();
	}
}
