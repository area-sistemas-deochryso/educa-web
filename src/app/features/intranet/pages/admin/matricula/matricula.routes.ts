import { Routes } from '@angular/router';

import { pendingChangesGuard } from '@core/guards';

/**
 * Rutas hijas del shell de Matrícula (`MatriculaShellComponent`). Heredan la autorización de `PAGOS_API_MANAGE`
 * vía `permissionPath` declarado en el padre (`intranet.routes.ts`, el mismo de Pagos) — ver
 * `.claude/reference/route-permission-sharing.md`. El BE sigue bajo `/api/pagos/fichas`.
 * Las estáticas (`alumnos`, `:id/firmar`) van antes de `:id`, que es el id de la ficha o la palabra `nueva`.
 */
export default [
	{
		path: '',
		pathMatch: 'full',
		loadComponent: () => import('./fichas/fichas-lista.component').then((m) => m.FichasListaComponent),
		title: 'Intranet - Matrícula: Fichas de inscripción',
		data: { breadcrumbLabel: 'Fichas de inscripción' },
	},
	{
		path: 'alumnos',
		loadComponent: () => import('./fichas/fichas-alumnos.component').then((m) => m.FichasAlumnosComponent),
		title: 'Intranet - Matrícula: Alumnos',
		data: { breadcrumbLabel: 'Alumnos' },
	},
	{
		// «:id/firmar» tiene más segmentos y no es un id de ficha. Carga perezosa (lleva el lienzo).
		path: ':id/firmar',
		loadComponent: () => import('./fichas/ficha-firma.component').then((m) => m.FichaFirmaComponent),
		// Con un trazo sin confirmar, salir de la pantalla pregunta antes (el componente es dueño del aviso).
		canDeactivate: [pendingChangesGuard],
		title: 'Intranet - Matrícula: Firmar ficha',
		data: { breadcrumbLabel: 'Firmar' },
	},
	{
		// `:id` es el id de la ficha o la palabra `nueva` (crear). Tras crear, la URL pasa al id sin recrear el componente.
		path: ':id',
		loadComponent: () => import('./fichas/ficha-form.component').then((m) => m.FichaFormComponent),
		// Con datos de la ficha sin guardar, salir de la pantalla pregunta antes (el formulario es dueño del aviso).
		canDeactivate: [pendingChangesGuard],
		title: 'Intranet - Matrícula: Ficha de inscripción',
		data: { breadcrumbLabel: 'Ficha' },
	},
] satisfies Routes;
