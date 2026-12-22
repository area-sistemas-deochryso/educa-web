import { ERROR_REPORT_LIMITS, type BreadcrumbPayload, type ErrorReportPayload } from './error-reporter.models';

export type ErrorOrigen = 'FRONTEND' | 'BACKEND' | 'NETWORK';

export interface SourceLocation {
	archivo: string | null;
	funcion: string | null;
	linea: number | null;
	columna: number | null;
}

/**
 * Determina el VERDADERO origen del error según HTTP status.
 * - status 0 → NETWORK (request nunca llegó)
 * - 408/502/503/504 → NETWORK
 * - navigator.onLine false → NETWORK
 * - 500+ → BACKEND
 * - 4xx → FRONTEND
 */
export function classifyHttpOrigin(status: number, isBrowser: boolean): ErrorOrigen {
	if (status === 0) return 'NETWORK';
	if (status === 408 || status === 502 || status === 503 || status === 504) return 'NETWORK';
	if (isBrowser && !navigator.onLine) return 'NETWORK';
	if (status >= 500) return 'BACKEND';
	return 'FRONTEND';
}

const GENERIC_FN_NAMES = /^(next|error|subscribe|run|invoke|handle|emit|push|call|apply|then|catch|callback|dispatch|trigger|fire|notify|send|process|execute)$/i;

/**
 * Extrae la cadena de llamadas legible del stack trace.
 * En Angular dev/prod todo va en chunks minificados — se extrae por nombres
 * legibles de funciones y se construye la cadena "fn1 ← fn2 ← fn3".
 */
export function parseSourceLocation(stack: string): SourceLocation | null {
	const readable: string[] = [];
	let location: { archivo: string; linea: number; columna: number } | null = null;

	for (const line of stack.split('\n')) {
		const trimmed = line.trim();
		if (!trimmed.startsWith('at ')) continue;

		// "at fnName (file:line:col)" — frame con nombre de función legible
		const withFn = /at\s+([A-Za-z_$][\w$.]+(?:\.\w+)*)\s+\((.+):(\d+):(\d+)\)/.exec(trimmed);
		// "at file:line:col" — frame anónimo/minificado, sin nombre de función
		const bare = !withFn ? /at\s+(.+):(\d+):(\d+)$/.exec(trimmed) : null;

		if (!location) {
			if (withFn) location = { archivo: withFn[2], linea: Number(withFn[3]), columna: Number(withFn[4]) };
			else if (bare) location = { archivo: bare[1], linea: Number(bare[2]), columna: Number(bare[3]) };
		}

		if (!withFn) continue;
		let fn = withFn[1].replace(/^Object\./, '').replace(/\.prototype\./, '.');
		fn = fn.replace(/^[a-z]{1,2}\./, '');
		if (fn.length <= 2) continue;
		if (GENERIC_FN_NAMES.test(fn)) continue;
		readable.push(fn);
		if (readable.length >= 3) break;
	}

	if (readable.length === 0 && !location) return null;
	return {
		funcion: readable.length > 0 ? readable.join(' ← ') : null,
		archivo: location?.archivo ?? null,
		linea: location?.linea ?? null,
		columna: location?.columna ?? null,
	};
}

/** Captura el call site actual para errores HTTP que no tienen stack propio */
export function captureCallSite(): string | null {
	try {
		const err = new Error();
		return err.stack?.substring(0, 2000) ?? null;
	} catch {
		return null;
	}
}

export function getBreadcrumbKey(status: number): string {
	if (status === 0 || status === 408 || status === 504) return 'http_network';
	if (status >= 500) return 'http_500';
	if (status === 422) return 'http_422';
	if (status === 400) return 'http_400';
	if (status === 401) return 'http_401';
	if (status === 403) return 'http_403';
	if (status === 409) return 'http_409';
	return 'default';
}

// #region Sanitización de payloads y URLs

/** Query params que se stripean completamente (cache-busting, tokens) */
const STRIP_PARAMS = new Set(['access_token', 'token', '_', 't', 'timestamp', 'cachebust', 'nocache']);

/**
 * Fragmentos que marcan una key como sensible. Se compara por patron (includes) y no por igualdad exacta
 * para cubrir variantes como `contrasenaActual`, `nuevaContrasena`, `newPassword`, `claveNueva`, `x-api-token`.
 */
const SENSITIVE_KEY_FRAGMENTS = [
	'password', 'passwd', 'pwd', 'contrasena', 'clave',
	'secret', 'token', 'authorization', 'cookie',
];
const SENSITIVE_RAW_PATTERN = new RegExp(
	`([\\w.-]*(?:${SENSITIVE_KEY_FRAGMENTS.join('|')})[\\w.-]*["']?\\s*[=:]\\s*["']?)[^&\\s"',;}]+`,
	'gi',
);

/** True si el nombre de campo parece contener una credencial (ignora mayusculas y la enie/acentos). */
export function isSensitiveKey(key: string): boolean {
	const normalized = key.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/n\u0303/g, 'n');
	return SENSITIVE_KEY_FRAGMENTS.some((fragment) => normalized.includes(fragment));
}

/** Enmascara `clave=valor`, `"clave":"valor"` y `Bearer xxx` dentro de un texto que no se pudo parsear como JSON. */
function maskRawText(raw: string): string {
	return raw
		.replace(SENSITIVE_RAW_PATTERN, '$1***')
		.replace(/Bearer\s+[\w.~+/-]+=*/gi, 'Bearer ***');
}
const DNI_KEYS = new Set(['dni', 'usuariodni']);

export function sanitizeUrl(url: string, isBrowser: boolean): string {
	try {
		const origin = isBrowser ? window.location.origin : 'http://localhost';
		const parsed = new URL(url, origin);

		// Preservar query params (sanitizados), solo stripear cache-busting y tokens
		const sanitizedParams = new URLSearchParams();
		for (const [key, value] of parsed.searchParams) {
			if (STRIP_PARAMS.has(key.toLowerCase())) continue;
			if (isSensitiveKey(key)) {
				sanitizedParams.set(key, '***');
			} else if (DNI_KEYS.has(key.toLowerCase())) {
				sanitizedParams.set(key, value.length >= 4 ? `***${value.slice(-4)}` : '***');
			} else {
				sanitizedParams.set(key, value);
			}
		}

		const qs = sanitizedParams.toString();
		const result = qs ? `${parsed.pathname}?${qs}` : parsed.pathname;
		return result.substring(0, 500);
	} catch {
		return url.split('?')[0].substring(0, 500);
	}
}

/**
 * Sanitiza un payload (request body o response body) para almacenamiento seguro.
 * Enmascara campos sensibles (passwords, tokens, DNIs).
 */
export function sanitizePayload(body: unknown, maxLength = 4000): string | null {
	if (body == null) return null;

	try {
		const str = typeof body === 'string' ? body : JSON.stringify(body);
		if (!str || str === '{}' || str === 'null') return null;

		const parsed = JSON.parse(str) as unknown;
		const sanitized = sanitizeObject(parsed);
		const result = JSON.stringify(sanitized);
		return result.length <= maxLength ? result : result.substring(0, maxLength - 12) + '...[truncado]';
	} catch {
		// Cuerpo no JSON (form-urlencoded, texto, objeto no serializable): nunca se envia crudo, se enmascara.
		const raw = maskRawText(String(body));
		return raw.length <= maxLength ? raw : raw.substring(0, maxLength - 12) + '...[truncado]';
	}
}

function sanitizeObject(obj: unknown): unknown {
	if (obj === null || obj === undefined) return obj;
	if (Array.isArray(obj)) return obj.map(sanitizeObject);
	if (typeof obj !== 'object') return obj;

	const result: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
		const lower = key.toLowerCase();
		if (isSensitiveKey(lower)) {
			result[key] = '***';
		} else if (DNI_KEYS.has(lower) && typeof value === 'string') {
			result[key] = value.length >= 4 ? `***${value.slice(-4)}` : '***';
		} else {
			result[key] = sanitizeObject(value);
		}
	}
	return result;
}

// #endregion

export function detectPlatform(isBrowser: boolean): 'WEB' | 'ANDROID' | 'IOS' {
	if (!isBrowser) return 'WEB';
	const ua = navigator.userAgent.toLowerCase();
	if (ua.includes('android') && ua.includes('capacitor')) return 'ANDROID';
	if ((ua.includes('iphone') || ua.includes('ipad')) && ua.includes('capacitor')) return 'IOS';
	return 'WEB';
}

// #region Conformidad del payload con el DTO del servidor

const L = ERROR_REPORT_LIMITS;
const VALID_SEVERIDAD = new Set(['CRITICAL', 'ERROR', 'WARNING']);
const VALID_PLATAFORMA = new Set(['WEB', 'ANDROID', 'IOS']);

function cut(value: string | null | undefined, max: number): string | null {
	return value == null ? null : value.substring(0, max);
}

/** Campo `[Required]`: el servidor rechaza vacío o solo espacios, así que se rellena. */
function required(value: string | null | undefined, max: number, fallback: string): string {
	return value && value.trim() ? value.substring(0, max) : fallback;
}

function conformBreadcrumb(b: BreadcrumbPayload): BreadcrumbPayload {
	return {
		tipo: required(b.tipo, L.breadcrumb.tipo, 'unknown'),
		descripcion: required(b.descripcion, L.breadcrumb.descripcion, '-'),
		ruta: required(b.ruta, L.breadcrumb.ruta, '/'),
		timestamp: Number.isFinite(b.timestamp) ? b.timestamp : Date.now(),
		metadata: cut(b.metadata, L.breadcrumb.metadata),
	};
}

/**
 * Único punto de conformidad: recorta todo a los límites del DTO y rellena los
 * `Required` con valores válidos. Todo payload (nuevo, del SW o heredado del
 * outbox) pasa por acá antes de enviarse, para que un 400 por tamaño no pueda
 * volver a ocurrir.
 */
export function conformPayload(payload: ErrorReportPayload): ErrorReportPayload {
	return {
		correlationId: cut(payload.correlationId, L.correlationId),
		origen: (cut(payload.origen, L.origen) ?? 'FRONTEND') as ErrorOrigen,
		mensaje: required(payload.mensaje, L.mensaje, '(sin mensaje)'),
		stackTrace: cut(payload.stackTrace, L.stackTrace),
		url: required(payload.url, L.url, '/'),
		httpMethod: cut(payload.httpMethod, L.httpMethod),
		httpStatus: payload.httpStatus ?? null,
		errorCode: cut(payload.errorCode, L.errorCode),
		severidad: (VALID_SEVERIDAD.has(payload.severidad) ? payload.severidad : 'ERROR') as ErrorReportPayload['severidad'],
		plataforma: (VALID_PLATAFORMA.has(payload.plataforma) ? payload.plataforma : 'WEB') as ErrorReportPayload['plataforma'],
		userAgent: required(payload.userAgent, L.userAgent, 'unknown'),
		sourceLocation: cut(payload.sourceLocation, L.sourceLocation),
		requestBody: cut(payload.requestBody, L.requestBody),
		responseBody: cut(payload.responseBody, L.responseBody),
		breadcrumbs: (payload.breadcrumbs ?? []).slice(0, L.breadcrumbs).map(conformBreadcrumb),
		clientEnvironment: cut(payload.clientEnvironment, L.clientEnvironment),
	};
}

// #endregion
