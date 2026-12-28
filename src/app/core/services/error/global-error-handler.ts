// #region Imports
import { DOCUMENT } from '@angular/common';
import { ErrorHandler, Injectable, inject, NgZone } from '@angular/core';
import { ErrorHandlerService } from './error-handler.service';
import { logger } from '@core/helpers';
import { StorageService } from '@core/services/storage';
import { UI_GENERIC_MESSAGES } from '@app/shared/constants';

// #endregion
// #region Chunk loading
// Mensajes por navegador/bundler cuando un chunk lazy ya no existe (deploy nuevo con hashes distintos).
// webpack: "Loading chunk"; Chrome/Edge: "Failed to fetch dynamically imported module";
// Firefox: "error loading dynamically imported module"; Safari: "Importing a module script failed".
const CHUNK_ERROR_PATTERNS = [
	'Loading chunk',
	'Failed to fetch dynamically imported module',
	'error loading dynamically imported module',
	'Importing a module script failed',
];
/** Un solo reload por ventana de tiempo: si el chunk sigue faltando tras recargar, no se entra en bucle. */
const CHUNK_RELOAD_WINDOW_MS = 60_000;

export function isChunkLoadError(message: string | undefined): boolean {
	return !!message && CHUNK_ERROR_PATTERNS.some((pattern) => message.includes(pattern));
}

// #endregion
// #region Implementation
@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
	// * Catches uncaught errors and forwards to ErrorHandlerService.
	private errorService = inject(ErrorHandlerService);
	private zone = inject(NgZone);
	private document = inject(DOCUMENT);
	private storage = inject(StorageService);

	/** `true` si se puede recargar ahora; registra el intento. Sin storage no se recarga (evita el bucle). */
	private claimChunkReload(now: number): boolean {
		const last = this.storage.getChunkReloadAt() ?? 0;
		if (now - last < CHUNK_RELOAD_WINDOW_MS) return false;
		return this.storage.setChunkReloadAt(now);
	}

	handleError(error: unknown): void {
		// Ejecutar en zona Angular para actualizar UI
		this.zone.run(() => {
			if (error instanceof Error) {
				// Ignorar errores de navegacion cancelada
				if (error.message?.includes('Navigation cancelled')) {
					logger.warn('[GlobalErrorHandler] Navigation cancelled:', error.message);
					return;
				}

				// Chunk lazy inexistente (deploy nuevo): recargar una vez para bajar la versión vigente.
				// Si ya se recargó hace poco, cae al flujo normal y se reporta como error real.
				if (isChunkLoadError(error.message) && this.claimChunkReload(Date.now())) {
					logger.warn('[GlobalErrorHandler] Chunk loading error, reloading...');
					this.document.location.reload();
					return;
				}

				this.errorService.handleClientError(error);
			} else {
				logger.error('[GlobalErrorHandler] Unknown error type:', error);
				this.errorService.handleClientError(
					new Error(`${UI_GENERIC_MESSAGES.unknownError}: ${String(error)}`),
				);
			}
		});
	}
}
// #endregion
