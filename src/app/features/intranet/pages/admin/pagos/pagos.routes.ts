import { Routes } from '@angular/router';

import { pendingChangesGuard } from '@core/guards';

/**
 * Rutas hijas del shell de Pagos (`PagosShellComponent`). Heredan la autorización de
 * `PAGOS_API_MANAGE` vía `permissionPath` declarado en el padre (`intranet.routes.ts`) — ver
 * `.claude/reference/route-permission-sharing.md`. Las pestañas sin entrada propia en el menú (Meses pagados, Matrícula y cargos (`consistencia`),
 * Configurar año, Importar) declaran `data.breadcrumbLabel` para que la miga de pan diga su nombre y no el del Panel. `deben` (Quiénes deben) es la única ruta agregada por el rediseño de navegación; las demás conservan su dirección y solo cambió su etiqueta. F5b (registrar pago), P123 F5 (consistencia), F5c (estado de cuenta, sin dato) y F6b (configurar año) y F6c (importar) suman hijas acá; el estado de cuenta tiene dos rutas (landing con buscador y `:estudianteId`).
 */
export default [
	{ path: '', redirectTo: 'panel', pathMatch: 'full' },
	{
		path: 'panel',
		loadComponent: () => import('./panel-cobranza/panel-cobranza.component').then((m) => m.PanelCobranzaComponent),
		title: 'Intranet - Pagos: Panel de cobranza',
	},
	{
		path: 'deben',
		loadComponent: () =>
			import('./quienes-deben-pantalla/quienes-deben-pantalla.component').then((m) => m.QuienesDebenPantallaComponent),
		title: 'Intranet - Pagos: Quiénes deben',
		data: { breadcrumbLabel: 'Quiénes deben' },
	},
	{
		path: 'registrar',
		loadComponent: () =>
			import('./registrar-pago/registrar-pago.component').then((m) => m.RegistrarPagoComponent),
		title: 'Intranet - Pagos: Registrar pago',
	},
	{
		path: 'meses-pagados',
		loadComponent: () =>
			import('./meses-pagados/meses-pagados.component').then((m) => m.MesesPagadosComponent),
		title: 'Intranet - Pagos: Meses pagados',
		data: { breadcrumbLabel: 'Meses pagados' },
	},
	{
		path: 'estado-cuenta',
		loadComponent: () => import('./estado-cuenta/estado-cuenta.component').then((m) => m.EstadoCuentaComponent),
		title: 'Intranet - Pagos: Estado de cuenta',
	},
	{
		path: 'estado-cuenta/:estudianteId',
		loadComponent: () => import('./estado-cuenta/estado-cuenta.component').then((m) => m.EstadoCuentaComponent),
		title: 'Intranet - Pagos: Estado de cuenta',
	},
	{
		path: 'sin-dato',
		loadComponent: () => import('./sin-dato/sin-dato.component').then((m) => m.SinDatoComponent),
		title: 'Intranet - Pagos: Cargos por confirmar',
	},
	{
		path: 'consistencia',
		loadComponent: () => import('./consistencia/consistencia.component').then((m) => m.ConsistenciaComponent),
		title: 'Intranet - Pagos: Matrícula y cargos',
		data: { breadcrumbLabel: 'Matrícula y cargos' },
	},
	{
		path: 'configurar-anio',
		loadComponent: () =>
			import('./configurar-anio/configurar-anio.component').then((m) => m.ConfigurarAnioComponent),
		// Con cambios sin guardar en parámetros, montos o cronograma, salir de la pestaña o del módulo pregunta antes.
		canDeactivate: [pendingChangesGuard],
		title: 'Intranet - Pagos: Configurar año',
		data: { breadcrumbLabel: 'Configurar año' },
	},
	{
		path: 'importar',
		loadComponent: () => import('./importacion/importacion.component').then((m) => m.ImportacionComponent),
		title: 'Intranet - Pagos: Importar desde Excel',
		data: { breadcrumbLabel: 'Importar desde Excel' },
	},
	// Las fichas de inscripción se mudaron al módulo Matrícula (`/intranet/admin/matricula`): estas URLs viejas
	// (favoritos, correos, avisos antiguos) redirigen. Mismo orden que allá: estáticas antes de `:id`.
	{ path: 'fichas', redirectTo: '/intranet/admin/matricula', pathMatch: 'full' },
	{ path: 'fichas/alumnos', redirectTo: '/intranet/admin/matricula/alumnos' },
	{ path: 'fichas/:id/firmar', redirectTo: '/intranet/admin/matricula/:id/firmar' },
	{ path: 'fichas/:id', redirectTo: '/intranet/admin/matricula/:id' },
] satisfies Routes;
