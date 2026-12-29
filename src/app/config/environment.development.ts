// #region Implementation
/**
 * Environment configuration for DEVELOPMENT
 * This file replaces environment.ts during development builds
 */
// * Development environment flags + API base URL.
export const environment = {
	production: false,

	// API Configuration - same-origin via proxy (proxy.conf.json redirige /api → localhost:5139)
	apiUrl: '',

	// Base URL de los videos promocionales de matrícula (carpeta con 1.mp4 ... 9.mp4)
	matriculaVideosBaseUrl: 'https://educa.blob.core.windows.net/matricula-2027',

	// Reporte de errores al monitor: apagado en desarrollo. Un `ng serve` apuntando a una BD compartida
	// o de producción ensuciaba el monitor con 502 de localhost. Ponerlo en true solo para probar el propio monitor.
	reportErrors: false,

	// Feature flags
	showIntranetLink: true,

	// Features en desarrollo (visibles solo en development)
	features: {
		horarios: true,
		calendario: true,
		quickAccess: true,
		notifications: false,
		voiceRecognition: false,
		profesor: true,
		estudiante: true,
		ctestK6: true,
		videoconferencias: true,
		campusNavigation: true,
		feedbackReport: true,
		rateLimitMonitoring: true,
		emailOutboxThrottleWidget: true,
		emailOutboxDeferFailWidget: true,
		emailOutboxDashboardDia: true,
		emailOutboxDiagnostico: true,
		auditoriaCorreos: true,
		emailBlacklistTab: true,
		emailDeferAlerts: true,
		emailQuarantineTab: true,
		emailDomainPausesTab: true,
		emailDeferEventsTab: true,
		emailRecipientView: true,
		runtimeHealth: true,
		dbDiagnostics: true,
	},

	// Debug panels (solo development)
	debug: {
		horarioSync: true,
		testTools: true,
	},
};

export type Environment = typeof environment;
// #endregion
