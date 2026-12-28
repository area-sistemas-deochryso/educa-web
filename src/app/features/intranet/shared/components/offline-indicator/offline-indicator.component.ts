import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { ConnectivityService } from '@core/services/connectivity';

const RECONNECTED_DISPLAY_MS = 3_000;

@Component({
	selector: 'app-offline-indicator',
	standalone: true,
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		@if (isOffline()) {
			<div class="offline-pill" role="alert" title="Sin conexión — los datos podrían no estar actualizados">
				<i class="pi pi-wifi" aria-hidden="true"></i>
				<span>Sin conexión</span>
			</div>
		} @else if (justReconnected()) {
			<div class="reconnected-pill" role="status">
				<i class="pi pi-check-circle" aria-hidden="true"></i>
				<span>Conexión restaurada</span>
			</div>
		}
	`,
	styles: `
		/* Píldora flotante: no ocupa espacio en el layout y no captura clics, así nunca tapa ni empuja contenido. */
		.offline-pill,
		.reconnected-pill {
			position: fixed;
			left: 1rem;
			bottom: 1rem;
			display: inline-flex;
			align-items: center;
			gap: 0.4rem;
			padding: 0.3rem 0.75rem;
			border-radius: 999px;
			color: #fff;
			font-size: 0.8rem;
			font-weight: 600;
			box-shadow: 0 2px 8px rgb(0 0 0 / 0.25);
			z-index: 1000;
			pointer-events: none;
		}

		.offline-pill {
			background: var(--orange-600, var(--orange-500));
		}

		.reconnected-pill {
			background: var(--green-600);
		}
	`,
})
export class OfflineIndicatorComponent {
	private connectivity = inject(ConnectivityService);
	private dismissTimer: ReturnType<typeof setTimeout> | null = null;

	readonly isOffline = toSignal(this.connectivity.isOnline$.pipe(map((online) => !online)), {
		initialValue: false,
	});
	readonly justReconnected = signal(false);

	constructor() {
		let wasOffline = false;
		effect(() => {
			const offline = this.isOffline();
			if (offline) {
				wasOffline = true;
				this.clearDismissTimer();
				this.justReconnected.set(false);
			} else if (wasOffline) {
				wasOffline = false;
				this.justReconnected.set(true);
				this.dismissTimer = setTimeout(() => this.justReconnected.set(false), RECONNECTED_DISPLAY_MS);
			}
		});
	}

	private clearDismissTimer(): void {
		if (this.dismissTimer) {
			clearTimeout(this.dismissTimer);
			this.dismissTimer = null;
		}
	}
}
