// #region Imports
import { environment } from '@config/environment';
import { CapabilityCode } from '@shared/types';

import {
	DomainId,
	DomainTone,
	HubBadgeKey,
} from './models/monitoreo-hub-badges.models';
// #endregion

// #region Tipos
type FeatureFlagKey = keyof typeof environment.features;

/** Agrupación de las pestañas de Correos en el shell. */
export type TileGroup = 'operation' | 'defenses' | 'data';

export interface DomainTile {
	label: string;
	route: string;
	icon: string;
	capability: CapabilityCode;
	featureFlag?: FeatureFlagKey;
	badgeKey?: HubBadgeKey;
	group?: TileGroup;
	description: string;
	/** La hoja tiene `CAP_Ruta` propia: no exige la del panel de Monitoreo (ver `monitoreo-access.ts`). */
	standalonePermission?: boolean;
}

export interface DomainDef {
	id: DomainId;
	label: string;
	icon: string;
	description: string;
	tone: DomainTone;
	tiles: DomainTile[];
}
// #endregion

// #region Catálogo declarativo de los 3 dominios
export const DOMAINS: DomainDef[] = [
	{
		id: 'correos',
		label: 'Correos',
		icon: 'pi pi-envelope',
		description: 'Bandeja, salud del envío, defensas y diagnóstico de los correos.',
		tone: 'blue',
		tiles: [
			{
				label: 'Bandeja',
				route: '/intranet/admin/monitoreo/correos/bandeja',
				group: 'operation',
				icon: 'pi pi-inbox',
				capability: 'EMAIL_OUTBOX_API_VIEW',
				badgeKey: 'bandeja',
				description: 'Todos los correos enviados: filtros por tipo, estado y fechas, contenido y exportación.',
			},
			{
				label: 'Dashboard del día',
				route: '/intranet/admin/monitoreo/correos/dashboard',
				group: 'operation',
				icon: 'pi pi-chart-bar',
				capability: 'EMAIL_OUTBOX_DASHBOARD_PAGE_VIEW',
				featureFlag: 'emailOutboxDashboardDia',
				badgeKey: 'dashboard',
				description: 'Envío del día: ritmo, remitentes, proveedores que reciben y actividad por hora.',
			},
			{
				label: 'Diagnóstico',
				route: '/intranet/admin/monitoreo/correos/diagnostico',
				group: 'operation',
				icon: 'pi pi-search',
				capability: 'EMAIL_OUTBOX_DIAGNOSTICO_PAGE_API_VIEW',
				featureFlag: 'emailOutboxDiagnostico',
				badgeKey: 'diagnostico',
				description: 'Direcciones candidatas a bloqueo y proveedores con muchos fallos.',
			},
			{
				label: 'Validación de datos',
				route: '/intranet/admin/monitoreo/correos/auditoria',
				group: 'data',
				icon: 'pi pi-history',
				capability: 'AUDITORIA_CORREOS_API_VIEW',
				featureFlag: 'auditoriaCorreos',
				description: 'Registros con correo inválido o ausente.',
			},
			{
				label: 'Blacklist',
				route: '/intranet/admin/monitoreo/correos/blacklist',
				group: 'defenses',
				icon: 'pi pi-ban',
				capability: 'EMAIL_BLACKLIST_API_MANAGE',
				featureFlag: 'emailBlacklistTab',
				badgeKey: 'blacklist',
				description: 'Destinatarios bloqueados permanentemente, con motivo y fecha.',
			},
			{
				label: 'Cuarentena',
				route: '/intranet/admin/monitoreo/correos/quarantine',
				group: 'defenses',
				icon: 'pi pi-clock',
				capability: 'EMAIL_QUARANTINE_API_MANAGE',
				featureFlag: 'emailQuarantineTab',
				description: 'Pausas temporales con auto-release. Promueve a blacklist al 3.er hit.',
			},
			{
				label: 'Dominios pausados',
				route: '/intranet/admin/monitoreo/correos/domain-pauses',
				group: 'defenses',
				icon: 'pi pi-pause',
				capability: 'EMAIL_DOMINIO_PAGE_VIEW',
				featureFlag: 'emailDomainPausesTab',
				description: 'Dominios receptores pausados con timeout y auto-resume.',
			},
			{
				label: 'Eventos de retraso',
				route: '/intranet/admin/monitoreo/correos/defer-events',
				group: 'defenses',
				icon: 'pi pi-replay',
				capability: 'EMAIL_DEFER_EVENTS_API_VIEW',
				featureFlag: 'emailDeferEventsTab',
				description: 'Historial de retrasos y fallos de entrega por destinatario.',
			},
			{
				label: 'Emails MailerSend',
				route: '/intranet/admin/monitoreo/correos/mailersend',
				group: 'operation',
				icon: 'pi pi-send',
				capability: 'EMAIL_MAILERSEND_PAGE_API_VIEW',
				standalonePermission: true,
				description: 'Actividad de MailerSend: en cola, rechazados, enviados y entregados.',
			},
		],
	},
	{
		id: 'incidencias',
		label: 'Incidencias',
		icon: 'pi pi-megaphone',
		description: 'Errores del sistema y reportes enviados por usuarios.',
		tone: 'red',
		tiles: [
			{
				label: 'Errores',
				route: '/intranet/admin/monitoreo/incidencias/errores',
				icon: 'pi pi-exclamation-circle',
				capability: 'ERROR_LOGS_API_VIEW',
				badgeKey: 'errores',
				description: 'Errores agrupados y su avance desde nuevo hasta resuelto.',
			},
			{
				label: 'Reportes de Usuarios',
				route: '/intranet/admin/monitoreo/incidencias/reportes',
				icon: 'pi pi-comment',
				capability: 'REPORTES_USUARIO_API_VIEW',
				badgeKey: 'reportes',
				description: 'Feedback manual: tipo, descripción y propuesta enviada por usuarios.',
			},
		],
	},
	{
		id: 'seguridad',
		label: 'Seguridad',
		icon: 'pi pi-shield',
		description: 'Saturación, abuso y peticiones rechazadas por límite.',
		tone: 'green',
		tiles: [
			{
				label: 'Límite de peticiones',
				route: '/intranet/admin/monitoreo/seguridad/rate-limit',
				icon: 'pi pi-bolt',
				capability: 'RATE_LIMIT_EVENTS_API_VIEW',
				featureFlag: 'rateLimitMonitoring',
				badgeKey: 'rateLimit',
				description: 'Peticiones rechazadas por límite: rutas y roles más afectados.',
			},
		],
	},
];
// #endregion
