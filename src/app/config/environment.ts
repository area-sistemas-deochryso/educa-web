// #region Implementation
/**
 * Environment configuration for PRODUCTION
 * This file is used by default when building for production
 */
// * Production environment flags + API base URL.
export const environment = {
	production: true,

	// API Configuration - same-origin via proxy (producción: hosting proxy redirige /api → backend)
	apiUrl: '',

	// Base URL de los videos promocionales de matrícula (carpeta con 1.mp4 ... 9.mp4)
	matriculaVideosBaseUrl: 'https://educa.blob.core.windows.net/matricula-2027',

	// Reporte de errores al monitor (ver environment.development.ts)
	reportErrors: true,

	// Feature flags
	showIntranetLink: true,

	// Features en desarrollo (ocultos en producción los que estén en false)
	features: {
		horarios: true,
		calendario: true,
		quickAccess: true,
		notifications: false,
		voiceRecognition: false,
		profesor: true, //? provisional de momento
		estudiante: true,
		ctestK6: true,
		videoconferencias: true,
		campusNavigation: false,
		feedbackReport: true,
		rateLimitMonitoring: true,
		emailOutboxThrottleWidget: false,
		emailOutboxDeferFailWidget: false,
		emailOutboxDashboardDia: true,
		emailOutboxDiagnostico: true,
		auditoriaCorreos: true,
		emailBlacklistTab: true,
		emailDeferAlerts: false,
		emailQuarantineTab: true,
		emailDomainPausesTab: true,
		emailDeferEventsTab: true,
		emailRecipientView: true,
		runtimeHealth: true,
		dbDiagnostics: true,
	},

	// Debug panels (siempre false en producción)
	debug: {
		horarioSync: false,
		testTools: false,
	},
};

export type Environment = typeof environment;
// #endregion
