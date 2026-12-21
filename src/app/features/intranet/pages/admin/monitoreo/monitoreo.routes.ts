// #region Imports
import { Route, Routes } from '@angular/router';

import { authGuard, permissionsGuard } from '@core/guards';
import { environment } from '@config/environment';

import { DomainId } from './models/monitoreo-hub-badges.models';
import { defaultTabGuard, tileSlug } from './monitoreo-access';
import { DOMAINS } from './monitoreo-hub.catalog';
// #endregion

// #region Route config per tab slug
interface TabRouteConfig {
	loadComponent: Route['loadComponent'];
	title: string;
}

const CORREOS_TAB_ROUTES: Record<string, TabRouteConfig> = {
	bandeja: {
		loadComponent: () => import('../email-outbox').then((m) => m.EmailOutboxComponent),
		title: 'Intranet - Bandeja de Correos',
	},
	dashboard: {
		loadComponent: () =>
			import('../email-outbox-dashboard-dia').then((m) => m.EmailOutboxDashboardDiaComponent),
		title: 'Intranet - Dashboard del día',
	},
	diagnostico: {
		loadComponent: () =>
			import('../email-outbox-diagnostico').then((m) => m.EmailOutboxDiagnosticoComponent),
		title: 'Intranet - Diagnóstico de Correos',
	},
	auditoria: {
		loadComponent: () =>
			import('../auditoria-correos').then((m) => m.AuditoriaCorreosComponent),
		title: 'Intranet - Validación de datos',
	},
	blacklist: {
		loadComponent: () =>
			import('../email-outbox/components/blacklist-tab/blacklist-tab.component').then(
				(m) => m.BlacklistTabComponent,
			),
		title: 'Intranet - Blacklist de Correos',
	},
	quarantine: {
		loadComponent: () =>
			import('../email-outbox/components/quarantine-tab/quarantine-tab.component').then(
				(m) => m.QuarantineTabComponent,
			),
		title: 'Intranet - Cuarentena de Correos',
	},
	'domain-pauses': {
		loadComponent: () =>
			import('../email-outbox/components/domain-pauses-tab/domain-pauses-tab.component').then(
				(m) => m.DomainPausesTabComponent,
			),
		title: 'Intranet - Dominios pausados',
	},
	mailersend: {
		loadComponent: () =>
			import('../mailersend-activity').then((m) => m.MailerSendActivityComponent),
		title: 'Intranet - Emails de MailerSend',
	},
	'defer-events': {
		loadComponent: () =>
			import('../email-outbox/components/defer-events-tab/defer-events-tab.component').then(
				(m) => m.DeferEventsTabComponent,
			),
		title: 'Intranet - Eventos de retraso',
	},
};

const INCIDENCIAS_TAB_ROUTES: Record<string, TabRouteConfig> = {
	errores: {
		loadComponent: () => import('../error-groups').then((m) => m.ErrorGroupsComponent),
		title: 'Intranet - Trazabilidad de Errores',
	},
	reportes: {
		loadComponent: () => import('../feedback-reports').then((m) => m.FeedbackReportsComponent),
		title: 'Intranet - Reportes de Usuarios',
	},
};

const SEGURIDAD_TAB_ROUTES: Record<string, TabRouteConfig> = {
	'rate-limit': {
		loadComponent: () => import('../rate-limit-events').then((m) => m.RateLimitEventsComponent),
		title: 'Intranet - Telemetría de Rate Limiting',
	},
};
// #endregion

// #region Builder — genera children desde catálogo + route configs
function buildDomainChildren(
	domainId: DomainId,
	tabRoutes: Record<string, TabRouteConfig>,
): Routes {
	const domain = DOMAINS.find((d) => d.id === domainId);
	if (!domain) return [];

	// Entrada del dominio: va a la primera pestaña que el usuario SÍ puede abrir (no a la primera del
	// catálogo). `permissionPath: 'intranet'` + `standalonePermission` evitan que el candado del panel
	// la bloquee antes de decidir; la decisión real la toma `defaultTabGuard`.
	const children: Routes = [
		{
			path: '',
			pathMatch: 'full',
			children: [],
			canActivate: [authGuard, defaultTabGuard(domainId)],
			data: { permissionPath: 'intranet', standalonePermission: true },
		},
	];

	for (const tile of domain.tiles) {
		if (tile.featureFlag && !environment.features[tile.featureFlag]) continue;

		const slug = tileSlug(tile);
		const config = tabRoutes[slug];
		if (!config) continue;

		children.push({
			path: slug,
			loadComponent: config.loadComponent,
			canActivate: [authGuard, permissionsGuard],
			data: {
				permissionPath: `intranet/admin/monitoreo/${domainId}/${slug}`,
				...(tile.standalonePermission ? { standalonePermission: true } : {}),
			},
			title: config.title,
		});
	}

	return children;
}
// #endregion

// #region Routes
export default [
	{
		path: '',
		loadComponent: () =>
			import('./monitoreo-hub.component').then((m) => m.MonitoreoHubComponent),
		title: 'Intranet - Monitoreo',
	},
	...(environment.features.emailRecipientView
		? [
				{
					path: 'correos/persona/by-entidad',
					loadComponent: () =>
						import('../recipient-view').then((m) => m.RecipientViewComponent),
					canActivate: [authGuard, permissionsGuard],
					data: { permissionPath: 'intranet/admin/monitoreo/correos/persona' },
					title: 'Intranet - Vista de Destinatario',
				},
				{
					path: 'correos/persona/:correo',
					loadComponent: () =>
						import('../recipient-view').then((m) => m.RecipientViewComponent),
					canActivate: [authGuard, permissionsGuard],
					data: { permissionPath: 'intranet/admin/monitoreo/correos/persona' },
					title: 'Intranet - Vista de Destinatario',
				},
			]
		: []),
	{
		path: 'correos/estudiante/:id',
		loadComponent: () =>
			import('../student-gap-profile').then((m) => m.StudentGapProfileComponent),
		canActivate: [authGuard, permissionsGuard],
		data: { permissionPath: 'intranet/admin/monitoreo/correos/dashboard' },
		title: 'Intranet - Perfil Estudiante (Gap)',
	},
	{
		path: 'correos',
		loadComponent: () =>
			import('./shells/monitoreo-shell.component').then((m) => m.MonitoreoShellComponent),
		data: { domainId: 'correos' as DomainId, permissionPath: 'intranet/admin/monitoreo' },
		children: buildDomainChildren('correos', CORREOS_TAB_ROUTES),
	},
	{
		path: 'incidencias',
		loadComponent: () =>
			import('./shells/monitoreo-shell.component').then((m) => m.MonitoreoShellComponent),
		data: { domainId: 'incidencias' as DomainId, permissionPath: 'intranet/admin/monitoreo' },
		children: buildDomainChildren('incidencias', INCIDENCIAS_TAB_ROUTES),
	},
	...(environment.features.rateLimitMonitoring
		? [
				{
					path: 'seguridad',
					loadComponent: () =>
						import('./shells/monitoreo-shell.component').then((m) => m.MonitoreoShellComponent),
					data: { domainId: 'seguridad' as DomainId, permissionPath: 'intranet/admin/monitoreo' },
					children: buildDomainChildren('seguridad', SEGURIDAD_TAB_ROUTES),
				},
			]
		: []),
] satisfies Routes;
// #endregion
