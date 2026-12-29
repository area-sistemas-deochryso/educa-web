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

	// Base URL de los videos promocionales de matrícula (carpeta con 1.mp4 ... 9.mp4)
	matriculaVideosBaseUrl: 'https://educa.blob.core.windows.net/matricula-2027',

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
		emailOutboxThrottleWidget: false,
		emailOutboxDeferFailWidget: false,
		emailDeferAlerts: false,
	},

	// Debug panels
	debug: {
		horarioSync: false,
		testTools: false,
	},
};

export type Environment = typeof environment;
// #endregion
