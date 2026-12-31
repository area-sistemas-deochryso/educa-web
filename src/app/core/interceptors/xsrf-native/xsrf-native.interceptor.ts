// #region Imports
import { HttpInterceptorFn, HttpXsrfTokenExtractor } from '@angular/common/http';
import { inject } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { environment } from '@config/environment';

// #endregion
// #region Implementation
const XSRF_HEADER = 'X-XSRF-TOKEN';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'QUERY', 'OPTIONS']);

/**
 * Envía el token CSRF desde la app nativa.
 *
 * El backend valida double-submit para las sesiones por cookie: compara la cookie `XSRF-TOKEN` con la cabecera
 * `X-XSRF-TOKEN` (CsrfValidationMiddleware). El interceptor de XSRF de Angular solo añade la cabecera cuando la
 * petición es del MISMO origen que la página. En la web lo es (`apiUrl` relativo, proxy). En Capacitor la página
 * vive en `https://localhost` y la API en `https://educa1.azurewebsites.net`: origen distinto, Angular no la
 * añade, y toda petición no-GET que exige CSRF responde 403 `CSRF_TOKEN_INVALID` (la tarjeta «Continuar como»,
 * cerrar sesión en el servidor, crear/editar/borrar). El login y el refresh están exentos, por eso no se notaba.
 *
 * `HttpXsrfTokenExtractor` lee `document.cookie`, que con `CapacitorCookies` habilitado devuelve las cookies
 * nativas de la API. En la web no hace nada: el interceptor de Angular ya cubre el caso.
 */
export const xsrfNativeInterceptor: HttpInterceptorFn = (req, next) => {
	if (!Capacitor.isNativePlatform()) return next(req);
	if (SAFE_METHODS.has(req.method) || req.headers.has(XSRF_HEADER)) return next(req);
	// Solo hacia nuestra API: el token no debe viajar a terceros.
	if (!environment.apiUrl || !req.url.startsWith(environment.apiUrl)) return next(req);

	const token = inject(HttpXsrfTokenExtractor).getToken();
	if (!token) return next(req);

	return next(req.clone({ headers: req.headers.set(XSRF_HEADER, token) }));
};
// #endregion
