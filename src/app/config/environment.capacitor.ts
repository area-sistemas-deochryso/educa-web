// #region Implementation
/**
 * Environment configuration for CAPACITOR (Android/iOS)
 * No reverse proxy — calls go directly to Azure backend
 */
export const environment = {
	production: true,

	// API Configuration - direct to Azure (no proxy in native app)
	// URL debe coincidir con netlify.toml redirects y educa1.azurewebsites.net
	apiUrl: 'https://educa1.azurewebsites.net',

	// Reporte de errores al monitor (ver environment.development.ts)
	reportErrors: true,

	// Feature flags
	showIntranetLink: true,

	// Features
	features: {
		horarios: true,
		calendario: true,
		quickAccess: true,
		notifications: false,
		voiceRecognition: false,
		profesor: true,
		estudiante: true,
		ctestK6: false,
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

	// Debug panels
	debug: {
		horarioSync: false,
		testTools: false,
	},
};

export type Environment = typeof environment;
// #endregion
