export interface ErrorReportPayload {
	correlationId: string | null;
	origen: ErrorOrigen;
	mensaje: string;
	stackTrace: string | null;
	url: string;
	httpMethod: string | null;
	httpStatus: number | null;
	errorCode: string | null;
	severidad: 'CRITICAL' | 'ERROR' | 'WARNING';
	plataforma: 'WEB' | 'ANDROID' | 'IOS';
	userAgent: string;
	sourceLocation: string | null;
	requestBody: string | null;
	responseBody: string | null;
	breadcrumbs: BreadcrumbPayload[];
	clientEnvironment: string | null;
}

export interface ClientEnvironmentSnapshot {
	viewport: { width: number; height: number };
	screen: { width: number; height: number };
	dpr: number;
	connectionType: string | null;
	capturedAt: string;
	metricsBuffer: ClientMetricsSnapshot[] | null;
}

export interface ClientMetricsSnapshot {
	ts: string;
	heapUsedMB: number | null;
	longTaskCount: number;
	batteryLevel: number | null;
}

export interface BreadcrumbPayload {
	tipo: string;
	descripcion: string;
	ruta: string;
	timestamp: number;
	metadata: string | null;
}

import type { ErrorOrigen } from './error-reporter.helpers';

export const BREADCRUMB_LIMITS: Record<string, number> = {
	js_unhandled: 30,
	http_500: 30,
	http_422: 15,
	http_400: 15,
	http_401: 10,
	http_403: 10,
	http_409: 10,
	http_network: 5,
	default: 15,
};

/**
 * Límites del DTO `ErrorFrontendDto` / `BreadcrumbDto` de `POST /api/sistema/errors`
 * (espejo manual de los `[StringLength]` / `[MaxLength]` del backend; ver
 * `educa-coord/contracts/api-catalog.md`). Un valor por encima devuelve 400.
 */
export const ERROR_REPORT_LIMITS = {
	correlationId: 50,
	mensaje: 500,
	stackTrace: 4000,
	url: 500,
	httpMethod: 10,
	errorCode: 50,
	severidad: 20,
	plataforma: 20,
	origen: 20,
	userAgent: 500,
	sourceLocation: 500,
	requestBody: 4000,
	responseBody: 2000,
	clientEnvironment: 2000,
	breadcrumbs: 30,
	breadcrumb: { tipo: 30, descripcion: 500, ruta: 200, metadata: 500 },
} as const;
