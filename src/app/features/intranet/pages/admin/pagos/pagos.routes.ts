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
	{
		path: 'fichas',
		loadComponent: () => import('./fichas/fichas-lista.component').then((m) => m.FichasListaComponent),
		title: 'Intranet - Pagos: Fichas de inscripción',
		data: { breadcrumbLabel: 'Fichas de inscripción' },
	},
	{
		// Antes de `fichas/:id`: «alumnos» no es un id de ficha.
		path: 'fichas/alumnos',
		loadComponent: () => import('./fichas/fichas-alumnos.component').then((m) => m.FichasAlumnosComponent),
		title: 'Intranet - Pagos: Fichas de alumnos',
		data: { breadcrumbLabel: 'Alumnos' },
	},
	{
		// Antes de `fichas/:id`: «:id/firmar» tiene más segmentos y no es un id de ficha. Carga perezosa (lleva el lienzo).
		path: 'fichas/:id/firmar',
		loadComponent: () => import('./fichas/ficha-firma.component').then((m) => m.FichaFirmaComponent),
		// Con un trazo sin confirmar, salir de la pantalla pregunta antes (el componente es dueño del aviso).
		canDeactivate: [pendingChangesGuard],
		title: 'Intranet - Pagos: Firmar ficha',
		data: { breadcrumbLabel: 'Firmar' },
	},
	{
		// `:id` es el id de la ficha o la palabra `nueva` (crear). Tras crear, la URL pasa al id sin recrear el componente.
		path: 'fichas/:id',
		loadComponent: () => import('./fichas/ficha-form.component').then((m) => m.FichaFormComponent),
		// Con datos de la ficha sin guardar, salir de la pantalla pregunta antes (el formulario es dueño del aviso).
		canDeactivate: [pendingChangesGuard],
		title: 'Intranet - Pagos: Ficha de inscripción',
		data: { breadcrumbLabel: 'Ficha' },
	},
] satisfies Routes;
