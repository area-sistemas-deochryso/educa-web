// #region Imports
import {
	ApplicationConfig,
	ErrorHandler,
	inject,
	LOCALE_ID,
	provideBrowserGlobalErrorListeners,
	provideZonelessChangeDetection,
} from '@angular/core';
import {
	withEnabledBlockingInitialNavigation,
	withPreloading,
	withViewTransitions,
} from '@angular/router';
import {
	apiResponseInterceptor,
	authInterceptor,
	clockSyncInterceptor,
	connectivityInterceptor,
	credentialsInterceptor,
	errorInterceptor,
	rateLimitInterceptor,
	requestTraceInterceptor,
	schemaVersionInterceptor,
	swCacheInvalidationInterceptor,
	timeoutInterceptor,
	viewAsInterceptor,
	xsrfNativeInterceptor,
} from '@core/interceptors';
import {
	provideClientHydration,
	withEventReplay,
	withNoIncrementalHydration,
} from '@angular/platform-browser';
import {
	provideHttpClient,
	withFetch,
	withInterceptors,
	withXsrfConfiguration,
} from '@angular/common/http';

import { DEBUG_CONFIG } from './core/helpers/debug/debug.type';
import { GlobalErrorHandler } from '@core/services/error';
import localeEs from '@angular/common/locales/es-PE';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideRouter } from '@angular/router';
import { registerLocaleData } from '@angular/common';
import { Capacitor } from '@capacitor/core';
import { AdaptivePreloadingStrategy } from '@core/services/preloading/adaptive-preloading.strategy';
import { provideViewTransitionGuard, SharedElementService } from '@core/helpers';
import { routes } from './app.routes';

// #endregion
// #region Implementation
registerLocaleData(localeEs, 'es-PE');

export const appConfig: ApplicationConfig = {
	providers: [
		provideZonelessChangeDetection(),
		provideBrowserGlobalErrorListeners(),
		provideRouter(
			routes,
			withPreloading(AdaptivePreloadingStrategy),
			withEnabledBlockingInitialNavigation(),
			// App nativa: sin View Transitions. En el WebView del celular de pruebas (Chromium 159, Android 17) cerrar
			// sesión, el cambio de pantalla más pesado, tumbaba el proceso renderer (SIGTRAP en el hilo Compositor).
			// Queda el fundido CSS de respaldo (`.has-vt` ausente).
			...(Capacitor.isNativePlatform()
				? []
				: [
						withViewTransitions({
							skipInitialTransition: true,
							onViewTransitionCreated: ({ transition }) =>
								inject(SharedElementService).track(transition),
						}),
					]),
		),
		provideViewTransitionGuard(),
		provideHttpClient(
			withFetch(),
			withInterceptors([
				credentialsInterceptor, // FIRST: ensure cookies are sent
				xsrfNativeInterceptor, // Native only: Angular skips X-XSRF-TOKEN for cross-origin API URLs
				authInterceptor, // Will be simplified (no-op) after full migration
				rateLimitInterceptor, // Throttle concurrent API requests + 429 backoff
				clockSyncInterceptor, // Detect clock skew from server Date headers
				viewAsInterceptor, // P92 F2: tag GET requests with the active "ver como" selection
				requestTraceInterceptor,
				schemaVersionInterceptor, // Plan WAL Resilience M4 — fingerprint en cache
				swCacheInvalidationInterceptor, // Auto-invalidate SW cache after mutations
				timeoutInterceptor, // 30s default — opt out with X-No-Timeout header
				connectivityInterceptor, // P10 F2: observa fallos/éxitos consecutivos para ConnectivityService
				apiResponseInterceptor,
				errorInterceptor,
			]),
			withXsrfConfiguration({
				cookieName: 'XSRF-TOKEN',
				headerName: 'X-XSRF-TOKEN',
			}),
		),
		provideAnimationsAsync(),
		{ provide: ErrorHandler, useClass: GlobalErrorHandler },
		{ provide: LOCALE_ID, useValue: 'es-PE' },
		provideClientHydration(withEventReplay(), withNoIncrementalHydration()),
		{
			provide: DEBUG_CONFIG,
			useValue: {
				enabled: true,
				minLevel: 'INFO',
				defaultPattern: '', // opcional: 'UI:*,API:*'
				storageKey: 'DEBUG',
				enableStackInTrace: true,
			},
		},
	],
};
// #endregion
