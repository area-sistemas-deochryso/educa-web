import { signal } from '@angular/core';

/**
 * Cuenta regresiva de bloqueo de cuenta. Lee los segundos restantes de una fuente
 * (deadline propio o AuthService) y notifica cada cambio; al llegar a cero se detiene
 * y notifica 0 para que el host rehabilite el envío.
 */
export class LockCountdown {
	readonly seconds = signal(0);
	private timer: ReturnType<typeof setInterval> | null = null;

	start(read: () => number, onChange: (left: number) => void): void {
		const initial = read();
		this.seconds.set(initial);
		if (initial <= 0) {
			this.stop();
			return;
		}
		if (this.timer !== null) return;
		this.timer = setInterval(() => {
			const left = read();
			this.seconds.set(left);
			if (left <= 0) this.stop();
			onChange(left);
		}, 1000);
	}

	stop(): void {
		if (this.timer !== null) {
			clearInterval(this.timer);
			this.timer = null;
		}
	}
}

/** Minutos a mostrar en el mensaje de bloqueo (mínimo 1). */
export function lockMinutes(seconds: number): number {
	return Math.max(1, Math.ceil(seconds / 60));
}
